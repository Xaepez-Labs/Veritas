// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/access/AccessControlUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/utils/ReentrancyGuardUpgradeable.sol";

interface IStakingManager {
    function getStake(address user) external view returns (uint256);
    function totalStaked() external view returns (uint256);
}

contract Governance is Initializable, AccessControlUpgradeable, UUPSUpgradeable, ReentrancyGuardUpgradeable {
    bytes32 public constant UPGRADER_ROLE = keccak256("UPGRADER_ROLE");

    IStakingManager public stakingManager;
    
    struct Proposal {
        uint256 id;
        address proposer;
        address target;
        bytes data;
        string description;
        uint256 votesFor;
        uint256 votesAgainst;
        uint256 startTime;
        uint256 endTime;
        bool executed;
        mapping(address => bool) hasVoted;
    }

    uint256 public proposalCount;
    mapping(uint256 => Proposal) public proposals;
    
    // Config
    uint256 public constant VOTING_DURATION = 3 days;
    uint256 public constant MIN_STAKE_TO_PROPOSE = 100 * 10**18; // 100 VERITAS

    event ProposalCreated(uint256 indexed id, address indexed proposer, address target, string description);
    event Voted(uint256 indexed id, address indexed voter, bool support, uint256 weight);
    event ProposalExecuted(uint256 indexed id);

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    function initialize(address _stakingManager) public initializer {
        __AccessControl_init();
        __UUPSUpgradeable_init();
        __ReentrancyGuard_init();

        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(UPGRADER_ROLE, msg.sender);
        
        stakingManager = IStakingManager(_stakingManager);
    }

    function propose(address target, bytes memory data, string memory description) external {
        require(stakingManager.getStake(msg.sender) >= MIN_STAKE_TO_PROPOSE, "Insufficient stake to propose");
        
        proposalCount++;
        Proposal storage p = proposals[proposalCount];
        p.id = proposalCount;
        p.proposer = msg.sender;
        p.target = target;
        p.data = data;
        p.description = description;
        p.startTime = block.timestamp;
        p.endTime = block.timestamp + VOTING_DURATION;
        
        emit ProposalCreated(proposalCount, msg.sender, target, description);
    }

    function vote(uint256 proposalId, bool support) external nonReentrant {
        Proposal storage p = proposals[proposalId];
        require(block.timestamp <= p.endTime, "Voting ended");
        require(!p.hasVoted[msg.sender], "Already voted");
        
        uint256 weight = stakingManager.getStake(msg.sender);
        require(weight > 0, "No voting power");
        
        if (support) {
            p.votesFor += weight;
        } else {
            p.votesAgainst += weight;
        }
        
        p.hasVoted[msg.sender] = true;
        emit Voted(proposalId, msg.sender, support, weight);
    }

    function execute(uint256 proposalId) external nonReentrant {
        Proposal storage p = proposals[proposalId];
        require(block.timestamp > p.endTime, "Voting not ended");
        require(!p.executed, "Already executed");
        require(p.votesFor > p.votesAgainst, "Proposal failed");
        
        // Simple majority for now. Could add quorum.
        
        p.executed = true;
        
        (bool success, ) = p.target.call(p.data);
        require(success, "Execution failed");
        
        emit ProposalExecuted(proposalId);
    }

    function _authorizeUpgrade(address newImplementation) internal override onlyRole(UPGRADER_ROLE) {}
}
