// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts-upgradeable/access/AccessControlUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";

interface IVeritasToken {
    function slash(address user, uint256 amount) external;
}

contract ServiceRegistry is Initializable, AccessControlUpgradeable, UUPSUpgradeable {
    bytes32 public constant UPGRADER_ROLE = keccak256("UPGRADER_ROLE");
    bytes32 public constant GOVERNANCE_ROLE = keccak256("GOVERNANCE_ROLE");

    mapping(address => bool) public isActiveService;
    mapping(address => string) public serviceNames;
    
    IVeritasToken public veritasToken;

    event ServiceRegistered(address indexed service, string name);
    event ServiceRemoved(address indexed service);
    event MalpracticeReported(address indexed reporter, address indexed user, string reason);

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    function initialize(address _veritasToken) public initializer {
        __AccessControl_init();
        __UUPSUpgradeable_init();

        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(GOVERNANCE_ROLE, msg.sender);
        _grantRole(UPGRADER_ROLE, msg.sender);
        
        veritasToken = IVeritasToken(_veritasToken);
    }

    function registerService(address serviceAddress, string memory name) external onlyRole(GOVERNANCE_ROLE) {
        require(serviceAddress != address(0), "Invalid address");
        isActiveService[serviceAddress] = true;
        serviceNames[serviceAddress] = name;
        emit ServiceRegistered(serviceAddress, name);
    }
    
    function removeService(address serviceAddress) external onlyRole(GOVERNANCE_ROLE) {
        isActiveService[serviceAddress] = false;
        emit ServiceRemoved(serviceAddress);
    }

    function reportMalpractice(address user, string memory reason) external virtual {
        require(isActiveService[msg.sender], "Caller is not an active service");
        
        // Slash logic could be defined here or just forwarded. 
        // The prompt says "Forwards a slash request to the Token contract".
        // Assuming a standard slash amount or logic handled by token, 
        // but token slash takes an amount. 
        // I'll define a default slash amount or let the service pass it?
        // The prompt signature for reportMalpractice is `reportMalpractice(address user, string reason)`.
        // It does not accept amount. So I must decide an amount or logic.
        // I will assume a default amount for now, say 1 token (1e18), or make it configurable.
        // For now I'll hardcode 10 tokens to demonstrate functionality.
        
        uint256 slashAmount = 10 * 10**18; // Default slash amount
        veritasToken.slash(user, slashAmount);
        
        emit MalpracticeReported(msg.sender, user, reason);
    }
    
    function setVeritasToken(address _veritasToken) external onlyRole(DEFAULT_ADMIN_ROLE) {
        veritasToken = IVeritasToken(_veritasToken);
    }

    function _authorizeUpgrade(address newImplementation) internal override onlyRole(UPGRADER_ROLE) {}
}
