// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts-upgradeable/access/AccessControlUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

interface ITrustID {
    function score(address user) external view returns (int256);
}

contract ArbitrationCourt is Initializable, AccessControlUpgradeable, UUPSUpgradeable {
    bytes32 public constant UPGRADER_ROLE = keccak256("UPGRADER_ROLE");

    IERC20 public veritasToken;
    ITrustID public trustID;

    enum Ruling { None, Refused, PlaintiffWins, DefendantWins }
    enum DisputeStatus { Open, Resolved }

    struct Dispute {
        uint256 id;
        address plaintiff;
        address defendant;
        string evidence;
        uint256 fee;
        DisputeStatus status;
        Ruling ruling;
        // Mapping cannot be in struct for public getter unless customized, 
        // but for internal logic it works. 
        // We won't expose the full struct via public getter if it contains mapping.
        // We'll rely on events for frontend or helper functions.
        uint256 totalVotes;
    }

    uint256 public nextDisputeId;
    mapping(uint256 => Dispute) public disputes;
    // Separate mappings for nested data to avoid struct issues
    mapping(uint256 => mapping(address => bool)) public hasVoted;
    mapping(uint256 => mapping(uint256 => uint256)) public voteCounts;
    
    uint256 public constant DISPUTE_FEE = 10 * 10**18; // 10 VERITAS
    uint256 public constant JUROR_MIN_SCORE = 50;

    event DisputeCreated(uint256 indexed id, address indexed plaintiff, address indexed defendant);
    event VoteCast(uint256 indexed id, address indexed juror, uint256 ruling);
    event DisputeResolved(uint256 indexed id, Ruling ruling);

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    function initialize(address _veritasToken, address _trustID) public initializer {
        __AccessControl_init();
        __UUPSUpgradeable_init();

        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(UPGRADER_ROLE, msg.sender);

        veritasToken = IERC20(_veritasToken);
        trustID = ITrustID(_trustID);
    }

    function createDispute(address defendant, string memory evidence) external {
        veritasToken.transferFrom(msg.sender, address(this), DISPUTE_FEE);
        
        uint256 id = nextDisputeId++;
        Dispute storage d = disputes[id];
        d.id = id;
        d.plaintiff = msg.sender;
        d.defendant = defendant;
        d.evidence = evidence;
        d.fee = DISPUTE_FEE;
        d.status = DisputeStatus.Open;
        
        emit DisputeCreated(id, msg.sender, defendant);
    }

    function vote(uint256 disputeId, uint256 rulingOption) external {
        require(rulingOption <= 3, "Invalid ruling option");
        Dispute storage d = disputes[disputeId];
        require(d.status == DisputeStatus.Open, "Dispute closed");
        require(!hasVoted[disputeId][msg.sender], "Already voted");
        require(trustID.score(msg.sender) >= int256(JUROR_MIN_SCORE), "Insufficient reputation");
        
        hasVoted[disputeId][msg.sender] = true;
        voteCounts[disputeId][rulingOption]++;
        d.totalVotes++;
        
        emit VoteCast(disputeId, msg.sender, rulingOption);
        
        // Check for resolution (simple threshold for demo: 3 votes)
        if (d.totalVotes >= 3) {
            _resolveDispute(disputeId);
        }
    }
    
    function _resolveDispute(uint256 disputeId) internal {
        Dispute storage d = disputes[disputeId];
        
        uint256 winningOption = 0;
        uint256 maxVotes = 0;
        
        for (uint256 i = 1; i <= 3; i++) {
            if (voteCounts[disputeId][i] > maxVotes) {
                maxVotes = voteCounts[disputeId][i];
                winningOption = i;
            }
        }
        
        d.ruling = Ruling(winningOption);
        d.status = DisputeStatus.Resolved;
        
        emit DisputeResolved(disputeId, d.ruling);
    }

    function _authorizeUpgrade(address newImplementation) internal override onlyRole(UPGRADER_ROLE) {}
}
