// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts-upgradeable/access/AccessControlUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";

interface ITrustID {
    function score(address user) external view returns (int256);
}

contract MediaNode is Initializable, AccessControlUpgradeable, UUPSUpgradeable {
    bytes32 public constant UPGRADER_ROLE = keccak256("UPGRADER_ROLE");

    ITrustID public trustID;
    
    struct Content {
        uint256 id;
        address submitter;
        string url;
        uint256 trueVotes;
        uint256 falseVotes;
        bool verified;
        bool rejected;
    }
    
    uint256 public nextContentId;
    mapping(uint256 => Content) public contents;
    mapping(uint256 => mapping(address => bool)) public hasVoted;

    // Hardcoded thresholds for prototype
    uint256 public constant MIN_SCORE_TO_VOTE = 20;
    uint256 public constant VOTES_FOR_CONSENSUS = 2; // Low for testing

    event ContentRegistered(uint256 indexed id, address indexed submitter, string url);
    event VoteCast(uint256 indexed id, address indexed voter, bool isReal);
    event ContentVerified(uint256 indexed id, bool isReal);

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    function initialize(address _trustID) public initializer {
        __AccessControl_init();
        __UUPSUpgradeable_init();

        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(UPGRADER_ROLE, msg.sender);
        
        trustID = ITrustID(_trustID);
    }

    function registerContent(string memory url) external {
        uint256 id = nextContentId++;
        contents[id] = Content({
            id: id,
            submitter: msg.sender,
            url: url,
            trueVotes: 0,
            falseVotes: 0,
            verified: false,
            rejected: false
        });
        
        emit ContentRegistered(id, msg.sender, url);
    }

    function voteContent(uint256 id, bool isReal) external {
        require(trustID.score(msg.sender) >= int256(MIN_SCORE_TO_VOTE), "Insufficient reputation");
        require(!hasVoted[id][msg.sender], "Already voted");
        require(contents[id].submitter != address(0), "Content does not exist");
        require(!contents[id].verified && !contents[id].rejected, "Already finalized");

        hasVoted[id][msg.sender] = true;
        
        if (isReal) {
            contents[id].trueVotes++;
        } else {
            contents[id].falseVotes++;
        }
        
        emit VoteCast(id, msg.sender, isReal);
        
        _checkConsensus(id);
    }
    
    function _checkConsensus(uint256 id) internal {
        // Simple consensus: Reach threshold
        if (contents[id].trueVotes >= VOTES_FOR_CONSENSUS) {
            contents[id].verified = true;
            emit ContentVerified(id, true);
        } else if (contents[id].falseVotes >= VOTES_FOR_CONSENSUS) {
            contents[id].rejected = true;
            emit ContentVerified(id, false);
        }
    }

    function _authorizeUpgrade(address newImplementation) internal override onlyRole(UPGRADER_ROLE) {}
}
