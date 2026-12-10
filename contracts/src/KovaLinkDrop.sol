// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IERC3009} from "./interfaces/IERC3009.sol";
import {EIP712} from "./lib/EIP712.sol";

/// @title KovaLinkDrop
/// @notice Escrows tUSD8 for bearer claim links. Recipients can claim with a signature and no gas.
contract KovaLinkDrop is EIP712, Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    struct Drop {
        address sender;
        uint96 amount;
        uint64 expiresAt;
        bytes32 secretHash;
        bool claimed;
        bool refunded;
    }

    bytes32 private constant CLAIM_TYPEHASH =
        keccak256("Claim(bytes32 dropId,bytes32 secretHash,address recipient,uint64 validUntil)");
    bytes32 private constant REFUND_TYPEHASH =
        keccak256("Refund(bytes32 dropId,uint64 validUntil)");

    IERC20 public immutable token;
    address public claimRelayer;
    mapping(bytes32 dropId => Drop) public drops;

    event LinkDropCreated(
        bytes32 indexed dropId,
        address indexed sender,
        uint256 amount,
        uint64 expiresAt,
        bytes32 secretHash
    );
    event LinkDropClaimed(bytes32 indexed dropId, address indexed recipient, uint256 amount);
    event LinkDropRefunded(bytes32 indexed dropId, address indexed sender, uint256 amount);

    error ZeroAddress();
    error ZeroAmount();
    error AmountTooLarge();
    error ExpiryInvalid();
    error DropExists();
    error UnknownDrop();
    error AlreadyClaimed();
    error AlreadyRefunded();
    error DropExpired();
    error SecretInvalid();
    error ClaimInvalid();
    error RefundInvalid();
    error NotClaimRelayer();
    error NotSender();

    constructor(IERC20 token_) EIP712("KovaLinkDrop", "1") Ownable(msg.sender) {
        if (address(token_) == address(0)) revert ZeroAddress();
        token = token_;
    }

    function setClaimRelayer(address nextRelayer) external onlyOwner {
        claimRelayer = nextRelayer;
    }

    function createNonce(bytes32 dropId) public view returns (bytes32) {
        return keccak256(abi.encode(address(this), dropId));
    }

    function claimDigest(
        bytes32 dropId,
        bytes32 secretHash,
        address recipient,
        uint64 validUntil
    ) public view returns (bytes32) {
        return _hashTypedDataV4(
            keccak256(abi.encode(CLAIM_TYPEHASH, dropId, secretHash, recipient, validUntil))
        );
    }

    function refundDigest(bytes32 dropId, uint64 validUntil) public view returns (bytes32) {
        return _hashTypedDataV4(keccak256(abi.encode(REFUND_TYPEHASH, dropId, validUntil)));
    }

    function createWithAuthorization(
        bytes32 dropId,
        address sender,
        uint256 amount,
        uint64 expiresAt,
        bytes32 secretHash,
        uint256 validAfter,
        uint256 validBefore,
        uint8 v,
        bytes32 r,
        bytes32 s
    ) external nonReentrant {
        if (sender == address(0)) revert ZeroAddress();
        if (amount == 0) revert ZeroAmount();
        if (amount > type(uint96).max) revert AmountTooLarge();
        if (expiresAt <= block.timestamp) revert ExpiryInvalid();
        if (secretHash == bytes32(0)) revert SecretInvalid();
        if (drops[dropId].sender != address(0)) revert DropExists();

        IERC3009(address(token)).receiveWithAuthorization(
            sender,
            address(this),
            amount,
            validAfter,
            validBefore,
            createNonce(dropId),
            v,
            r,
            s
        );

        drops[dropId] = Drop({
            sender: sender,
            amount: uint96(amount),
            expiresAt: expiresAt,
            secretHash: secretHash,
            claimed: false,
            refunded: false
        });

        emit LinkDropCreated(dropId, sender, amount, expiresAt, secretHash);
    }

    function claimWithSignature(
        bytes32 dropId,
        bytes32 secret,
        address recipient,
        uint64 validUntil,
        bytes calldata signature
    ) external nonReentrant {
        Drop storage drop = drops[dropId];
        _validateClaim(drop, secret, recipient);
        if (validUntil < block.timestamp) revert ClaimInvalid();
        if (ECDSA.recover(claimDigest(dropId, drop.secretHash, recipient, validUntil), signature) != recipient) {
            revert ClaimInvalid();
        }
        _claim(dropId, drop, recipient);
    }

    function claim(bytes32 dropId, bytes32 secret, address recipient) external nonReentrant {
        if (msg.sender != claimRelayer) revert NotClaimRelayer();
        Drop storage drop = drops[dropId];
        _validateClaim(drop, secret, recipient);
        _claim(dropId, drop, recipient);
    }

    function refund(bytes32 dropId) external nonReentrant {
        Drop storage drop = drops[dropId];
        if (drop.sender == address(0)) revert UnknownDrop();
        if (drop.sender != msg.sender) revert NotSender();
        _refund(dropId, drop);
    }

    /// @notice Gasless refund path. The sender signs a refund intent and Kova's
    /// relayer submits it, so the sender never needs tQDAY.
    function refundWithSignature(
        bytes32 dropId,
        uint64 validUntil,
        bytes calldata signature
    ) external nonReentrant {
        Drop storage drop = drops[dropId];
        if (drop.sender == address(0)) revert UnknownDrop();
        if (validUntil < block.timestamp) revert RefundInvalid();
        if (ECDSA.recover(refundDigest(dropId, validUntil), signature) != drop.sender) {
            revert RefundInvalid();
        }
        _refund(dropId, drop);
    }

    function _refund(bytes32 dropId, Drop storage drop) private {
        if (drop.claimed) revert AlreadyClaimed();
        if (drop.refunded) revert AlreadyRefunded();
        if (block.timestamp <= drop.expiresAt) revert ExpiryInvalid();

        drop.refunded = true;
        uint256 amount = uint256(drop.amount);
        token.safeTransfer(drop.sender, amount);

        emit LinkDropRefunded(dropId, drop.sender, amount);
    }

    function _validateClaim(Drop storage drop, bytes32 secret, address recipient) private view {
        if (drop.sender == address(0)) revert UnknownDrop();
        if (drop.claimed) revert AlreadyClaimed();
        if (drop.refunded) revert AlreadyRefunded();
        if (block.timestamp > drop.expiresAt) revert DropExpired();
        if (recipient == address(0)) revert ZeroAddress();
        if (keccak256(abi.encode(secret)) != drop.secretHash) revert SecretInvalid();
    }

    function _claim(bytes32 dropId, Drop storage drop, address recipient) private {
        drop.claimed = true;
        uint256 amount = uint256(drop.amount);
        token.safeTransfer(recipient, amount);
        emit LinkDropClaimed(dropId, recipient, amount);
    }
}
