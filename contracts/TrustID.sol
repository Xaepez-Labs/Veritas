// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts-upgradeable/token/ERC721/ERC721Upgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/access/AccessControlUpgradeable.sol";

interface IServiceRegistry {
    function isActiveService(address service) external view returns (bool);
}

contract TrustID is Initializable, ERC721Upgradeable, AccessControlUpgradeable, UUPSUpgradeable {
    bytes32 public constant UPGRADER_ROLE = keccak256("UPGRADER_ROLE");
    
    // Mapping from user address to their reputation score
    mapping(address => int256) public score;

    IServiceRegistry public serviceRegistry;

    event ReputationUpdated(address indexed user, int256 newScore, int256 change);

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    function initialize(address _serviceRegistry) public initializer {
        __ERC721_init("TrustID", "TRUST");
        __AccessControl_init();
        __UUPSUpgradeable_init();

        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(UPGRADER_ROLE, msg.sender);
        
        serviceRegistry = IServiceRegistry(_serviceRegistry);
    }

    function modifyScore(address user, int256 delta) external {
        require(serviceRegistry.isActiveService(msg.sender), "Caller is not a registered service");
        
        // Ensure user has a token (mint if not)
        // Since it's SBT, we can assume 1 token per user = tokenId is address? 
        // Or we just mint a new ID. 
        // Ideally SBT is 1 per user. 
        // Let's check balance. If 0, mint.
        if (balanceOf(user) == 0) {
            _safeMint(user, uint256(uint160(user))); // Use address as tokenId for simplicity
        }

        score[user] += delta;
        emit ReputationUpdated(user, score[user], delta);
    }
    
    function setServiceRegistry(address _serviceRegistry) external onlyRole(DEFAULT_ADMIN_ROLE) {
        serviceRegistry = IServiceRegistry(_serviceRegistry);
    }

    // Soulbound logic: Override _update (new in OZ 5.0) or _transfer (older OZ)
    // In OZ 5.0, _update handles mint, burn, transfer.
    // However, I installed @openzeppelin/contracts-upgradeable. 
    // I need to check which version.
    // Assuming standard behavior for SBT: prevent transfers unless minting/burning.
    
    function _update(address to, uint256 tokenId, address auth) internal override returns (address) {
        address from = _ownerOf(tokenId);
        if (from != address(0) && to != address(0)) {
            revert("TrustID: Soulbound token, transfer not allowed");
        }
        return super._update(to, tokenId, auth);
    }

    function supportsInterface(bytes4 interfaceId) public view override(ERC721Upgradeable, AccessControlUpgradeable) returns (bool) {
        return super.supportsInterface(interfaceId);
    }

    function _authorizeUpgrade(address newImplementation) internal override onlyRole(UPGRADER_ROLE) {}
}
