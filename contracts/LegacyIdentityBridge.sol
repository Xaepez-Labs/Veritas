// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";
import "@openzeppelin/contracts-upgradeable/access/AccessControlUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";

interface ITrustID {
    function modifyScore(address user, int256 delta) external;
}

contract LegacyIdentityBridge is Initializable, AccessControlUpgradeable, UUPSUpgradeable {
    using ECDSA for bytes32;
    using MessageHashUtils for bytes32;

    bytes32 public constant UPGRADER_ROLE = keccak256("UPGRADER_ROLE");
    bytes32 public constant ORACLE_ROLE = keccak256("ORACLE_ROLE");

    ITrustID public trustID;
    
    mapping(string => address) public linkedIdentities;
    mapping(address => bool) public hasLinked;

    event IdentityLinked(address indexed user, string web2Id, uint256 timestamp);

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    function initialize(address _trustID) public initializer {
        __AccessControl_init();
        __UUPSUpgradeable_init();

        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(UPGRADER_ROLE, msg.sender);
        _grantRole(ORACLE_ROLE, msg.sender);

        trustID = ITrustID(_trustID);
    }

    function linkIdentity(bytes memory signature, string memory web2Id) external {
        require(!hasLinked[msg.sender], "User already linked an identity");
        require(linkedIdentities[web2Id] == address(0), "Web2 ID already linked");

        // Verify signature: Signed message must be (userAddress + web2Id)
        bytes32 messageHash = keccak256(abi.encodePacked(msg.sender, web2Id));
        bytes32 ethSignedMessageHash = messageHash.toEthSignedMessageHash();
        
        address signer = ethSignedMessageHash.recover(signature);
        require(hasRole(ORACLE_ROLE, signer), "Invalid signature from oracle");

        linkedIdentities[web2Id] = msg.sender;
        hasLinked[msg.sender] = true;

        trustID.modifyScore(msg.sender, 50);

        emit IdentityLinked(msg.sender, web2Id, block.timestamp);
    }

    function _authorizeUpgrade(address newImplementation) internal override onlyRole(UPGRADER_ROLE) {}
}
