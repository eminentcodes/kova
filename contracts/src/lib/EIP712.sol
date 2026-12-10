// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title EIP712
/// @notice Minimal EIP-712 domain implementation that stays Shanghai-safe.
/// @dev OpenZeppelin 5.6 pulls `Bytes.sol` into EIP712, and `Bytes.sol` uses
/// the Cancun-only `mcopy` opcode. Aevum targets Shanghai, so Kova keeps this
/// small local implementation instead of importing the upstream base.
abstract contract EIP712 {
    bytes32 private constant DOMAIN_TYPEHASH =
        keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)");

    bytes32 private immutable _nameHash;
    bytes32 private immutable _versionHash;
    bytes32 private immutable _cachedDomainSeparator;
    uint256 private immutable _cachedChainId;
    address private immutable _cachedThis;

    constructor(string memory name, string memory version) {
        _nameHash = keccak256(bytes(name));
        _versionHash = keccak256(bytes(version));
        _cachedDomainSeparator = _buildDomainSeparator(
            _nameHash,
            _versionHash,
            block.chainid,
            address(this)
        );
        _cachedChainId = block.chainid;
        _cachedThis = address(this);
    }

    function _domainSeparatorV4() internal view returns (bytes32) {
        if (block.chainid == _cachedChainId && address(this) == _cachedThis) {
            return _cachedDomainSeparator;
        }
        return
            _buildDomainSeparator(
                _nameHash,
                _versionHash,
                block.chainid,
                address(this)
            );
    }

    function _hashTypedDataV4(bytes32 structHash) internal view returns (bytes32) {
        return keccak256(abi.encodePacked("\x19\x01", _domainSeparatorV4(), structHash));
    }

    function _buildDomainSeparator(
        bytes32 nameHash,
        bytes32 versionHash,
        uint256 chainId,
        address verifyingContract
    ) private pure returns (bytes32) {
        return
            keccak256(
                abi.encode(
                    DOMAIN_TYPEHASH,
                    nameHash,
                    versionHash,
                    chainId,
                    verifyingContract
                )
            );
    }
}
