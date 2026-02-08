// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/access/AccessControlUpgradeable.sol";
import "../interfaces/IVeritasHub.sol";

// We need to define IVeritasHub more concretely or import specific interfaces
// In previous steps we defined contracts. We will use them directly or via interface.
// Let's assume we want to use the ServiceRegistry and TrustID.

interface ITrustID {
    function score(address user) external view returns (int256);
}

interface IServiceRegistry {
    function reportMalpractice(address user, string memory reason) external;
}

contract ScienceLab is Initializable, AccessControlUpgradeable, UUPSUpgradeable {
    bytes32 public constant UPGRADER_ROLE = keccak256("UPGRADER_ROLE");

    ITrustID public trustID;
    IServiceRegistry public serviceRegistry;
    
    // Minimum score required to submit a paper
    int256 public constant MIN_SCORE = 10;

    event PaperSubmitted(address indexed researcher, string ipfsHash);

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    function initialize(address _trustID, address _serviceRegistry) public initializer {
        __AccessControl_init();
        __UUPSUpgradeable_init();

        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(UPGRADER_ROLE, msg.sender);
        
        trustID = ITrustID(_trustID);
        serviceRegistry = IServiceRegistry(_serviceRegistry);
    }
    
    function submitPaper(string memory ipfsHash) external {
        // Check reputation
        int256 userScore = trustID.score(msg.sender);
        require(userScore >= MIN_SCORE, "Insufficient reputation to publish");
        
        emit PaperSubmitted(msg.sender, ipfsHash);
    }
    
    function reportPlagiarism(address researcher) external {
        // Anyone can report? Or maybe only other researchers?
        // For simplicity, anyone with a positive score?
        // Let's just allow reporting via the registry.
        
        // This contract must be a registered service in ServiceRegistry to call reportMalpractice
        serviceRegistry.reportMalpractice(researcher, "Plagiarism Detected");
    }

    function _authorizeUpgrade(address newImplementation) internal override onlyRole(UPGRADER_ROLE) {}
}
