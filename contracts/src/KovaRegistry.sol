// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/// @title KovaRegistry
/// @notice Human-readable merchant handles, payout addresses and verification flags.
contract KovaRegistry is Ownable {
    struct Merchant {
        address owner;
        address payout;
        string handle;
        string name;
        string metadataURI;
        bool verified;
    }

    mapping(bytes32 handleHash => Merchant) private _merchants;
    mapping(address payout => bytes32 handleHash) private _payoutToHandle;
    mapping(bytes32 handleHash => bool) private _exists;

    event MerchantRegistered(
        bytes32 indexed handleHash,
        string handle,
        address indexed owner,
        address payout,
        string name
    );
    event PayoutUpdated(bytes32 indexed handleHash, address oldPayout, address newPayout);
    event MerchantVerified(bytes32 indexed handleHash, bool verified);

    error HandleExists();
    error HandleInvalid();
    error PayoutInUse();
    error ZeroAddress();
    error NotMerchant();
    error UnknownMerchant();

    constructor(address initialOwner) Ownable(initialOwner) {}

    function register(
        bytes32 handleHash,
        address payout,
        string calldata handle,
        string calldata name,
        string calldata metadataURI
    ) external {
        if (payout == address(0)) revert ZeroAddress();
        if (_exists[handleHash]) revert HandleExists();
        if (_payoutToHandle[payout] != bytes32(0)) revert PayoutInUse();
        if (keccak256(bytes(handle)) != handleHash) revert HandleInvalid();
        uint256 length = bytes(handle).length;
        if (length < 3 || length > 32) revert HandleInvalid();

        _merchants[handleHash] = Merchant({
            owner: msg.sender,
            payout: payout,
            handle: handle,
            name: name,
            metadataURI: metadataURI,
            verified: false
        });
        _payoutToHandle[payout] = handleHash;
        _exists[handleHash] = true;

        emit MerchantRegistered(handleHash, handle, msg.sender, payout, name);
    }

    function setPayout(bytes32 handleHash, address payout) external {
        Merchant storage merchant = _merchants[handleHash];
        if (!_exists[handleHash]) revert UnknownMerchant();
        if (merchant.owner != msg.sender) revert NotMerchant();
        if (payout == address(0)) revert ZeroAddress();
        if (_payoutToHandle[payout] != bytes32(0)) revert PayoutInUse();

        address oldPayout = merchant.payout;
        delete _payoutToHandle[oldPayout];
        _payoutToHandle[payout] = handleHash;
        merchant.payout = payout;

        emit PayoutUpdated(handleHash, oldPayout, payout);
    }

    function verify(bytes32 handleHash, bool status) external onlyOwner {
        if (!_exists[handleHash]) revert UnknownMerchant();
        _merchants[handleHash].verified = status;
        emit MerchantVerified(handleHash, status);
    }

    function merchantOf(bytes32 handleHash) external view returns (Merchant memory) {
        return _merchants[handleHash];
    }

    function merchantByPayout(address payout) external view returns (Merchant memory) {
        return _merchants[_payoutToHandle[payout]];
    }

    function handleOf(address payout) external view returns (bytes32) {
        return _payoutToHandle[payout];
    }

    function isVerified(address payout) external view returns (bool) {
        return _merchants[_payoutToHandle[payout]].verified;
    }

    function exists(bytes32 handleHash) external view returns (bool) {
        return _exists[handleHash];
    }
}

