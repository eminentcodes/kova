// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IERC3009} from "./interfaces/IERC3009.sol";

interface IKovaRegistry {
    function isVerified(address payout) external view returns (bool);
}

/// @title KovaCheckout
/// @notice Settles verified merchant payments with signed quotes and EIP-3009 authorizations.
contract KovaCheckout is EIP712, Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    struct OrderQuote {
        bytes32 orderId;
        address merchant;
        uint256 amount;
        uint64 expiresAt;
        bytes32 fxQuoteHash;
    }

    struct Payment {
        address payer;
        address merchant;
        uint256 amount;
        uint64 paidAt;
    }

    bytes32 private constant ORDER_QUOTE_TYPEHASH =
        keccak256("OrderQuote(bytes32 orderId,address merchant,uint256 amount,uint64 expiresAt,bytes32 fxQuoteHash)");

    IERC20 public immutable token;
    IKovaRegistry public immutable registry;
    address public treasury;
    address public quoteSigner;
    uint256 public feeBps;
    bool public paused;

    mapping(bytes32 orderId => Payment) public payments;

    event PaymentReceived(
        bytes32 indexed orderId,
        address indexed payer,
        address indexed merchant,
        uint256 amount,
        uint256 fee,
        bytes32 fxQuoteHash,
        uint64 paidAt
    );

    error Paused();
    error ZeroAddress();
    error ZeroAmount();
    error QuoteExpired();
    error QuoteInvalid();
    error MerchantNotVerified();
    error AlreadyPaid();
    error ValidityWindowInvalid();
    error FeeTooHigh();

    constructor(
        IERC20 token_,
        address registry_,
        address treasury_,
        address quoteSigner_,
        uint256 feeBps_
    ) EIP712("KovaCheckout", "1") Ownable(msg.sender) {
        if (address(token_) == address(0) || registry_ == address(0) || treasury_ == address(0) || quoteSigner_ == address(0)) {
            revert ZeroAddress();
        }
        if (feeBps_ > 100) revert FeeTooHigh();
        token = token_;
        registry = IKovaRegistry(registry_);
        treasury = treasury_;
        quoteSigner = quoteSigner_;
        feeBps = feeBps_;
    }

    function setTreasury(address nextTreasury) external onlyOwner {
        if (nextTreasury == address(0)) revert ZeroAddress();
        treasury = nextTreasury;
    }

    function setQuoteSigner(address nextSigner) external onlyOwner {
        if (nextSigner == address(0)) revert ZeroAddress();
        quoteSigner = nextSigner;
    }

    function setFeeBps(uint256 nextFeeBps) external onlyOwner {
        if (nextFeeBps > 100) revert FeeTooHigh();
        feeBps = nextFeeBps;
    }

    function setPaused(bool nextPaused) external onlyOwner {
        paused = nextPaused;
    }

    function quoteDigest(OrderQuote calldata quote) public view returns (bytes32) {
        return _hashTypedDataV4(
            keccak256(
                abi.encode(
                    ORDER_QUOTE_TYPEHASH,
                    quote.orderId,
                    quote.merchant,
                    quote.amount,
                    quote.expiresAt,
                    quote.fxQuoteHash
                )
            )
        );
    }

    function authorizationNonce(bytes32 orderId) public view returns (bytes32) {
        return keccak256(abi.encode(address(this), orderId));
    }

    function isPaid(bytes32 orderId) external view returns (bool) {
        return payments[orderId].payer != address(0);
    }

    function paymentOf(bytes32 orderId) external view returns (Payment memory) {
        return payments[orderId];
    }

    function payWithAuthorization(
        OrderQuote calldata quote,
        bytes calldata quoteSignature,
        address payer,
        uint256 validAfter,
        uint256 validBefore,
        uint8 v,
        bytes32 r,
        bytes32 s
    ) external nonReentrant {
        _validateQuote(quote, quoteSignature, payer);
        if (validBefore <= block.timestamp || validBefore > block.timestamp + 1 hours) {
            revert ValidityWindowInvalid();
        }

        IERC3009(address(token)).receiveWithAuthorization(
            payer,
            address(this),
            quote.amount,
            validAfter,
            validBefore,
            authorizationNonce(quote.orderId),
            v,
            r,
            s
        );

        _settle(quote, payer);
    }

    function pay(OrderQuote calldata quote, bytes calldata quoteSignature) external nonReentrant {
        _validateQuote(quote, quoteSignature, msg.sender);
        token.safeTransferFrom(msg.sender, address(this), quote.amount);
        _settle(quote, msg.sender);
    }

    function _validateQuote(
        OrderQuote calldata quote,
        bytes calldata quoteSignature,
        address payer
    ) private view {
        if (paused) revert Paused();
        if (payer == address(0)) revert ZeroAddress();
        if (quote.merchant == address(0)) revert ZeroAddress();
        if (quote.amount == 0) revert ZeroAmount();
        if (quote.expiresAt < block.timestamp) revert QuoteExpired();
        if (payments[quote.orderId].payer != address(0)) revert AlreadyPaid();
        if (!registry.isVerified(quote.merchant)) revert MerchantNotVerified();
        if (ECDSA.recover(quoteDigest(quote), quoteSignature) != quoteSigner) revert QuoteInvalid();
    }

    function _settle(OrderQuote calldata quote, address payer) private {
        uint256 fee = Math.mulDiv(quote.amount, feeBps, 10_000);
        uint256 net = quote.amount - fee;

        payments[quote.orderId] = Payment({
            payer: payer,
            merchant: quote.merchant,
            amount: quote.amount,
            paidAt: uint64(block.timestamp)
        });

        token.safeTransfer(quote.merchant, net);
        if (fee > 0) token.safeTransfer(treasury, fee);

        emit PaymentReceived(
            quote.orderId,
            payer,
            quote.merchant,
            quote.amount,
            fee,
            quote.fxQuoteHash,
            uint64(block.timestamp)
        );
    }
}