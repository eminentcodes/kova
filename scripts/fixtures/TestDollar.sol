pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "contracts/src/lib/EIP712.sol";

contract TestDollar is ERC20, EIP712 {
    bytes32 private constant AUTH_TYPE = keccak256("ReceiveWithAuthorization(address from,address to,uint256 value,uint256 validAfter,uint256 validBefore,bytes32 nonce)");
    mapping(address => mapping(bytes32 => bool)) private used;

    constructor(address payer, address sender) ERC20("Test dollar", "tUSD8") EIP712("tUSD8", "2") {
        _mint(payer, 100_000_000);
        _mint(sender, 100_000_000);
    }

    function decimals() public pure override returns (uint8) { return 6; }

    function receiveWithAuthorization(address from, address to, uint256 value, uint256 validAfter, uint256 validBefore, bytes32 nonce, uint8 parity, bytes32 sigR, bytes32 sigS) external {
        require(msg.sender == to && !used[from][nonce]);
        require(block.timestamp > validAfter && block.timestamp < validBefore);
        bytes32 digest = _hashTypedDataV4(keccak256(abi.encode(AUTH_TYPE, from, to, value, validAfter, validBefore, nonce)));
        require(ECDSA.recover(digest, parity, sigR, sigS) == from);
        used[from][nonce] = true;
        _transfer(from, to, value);
    }
}
