// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./ServiceRegistry.sol";
import "./StakingManager.sol";

contract ServiceRegistryV2 is ServiceRegistry {
    StakingManager public stakingManager;

    // We can't easily add state variables in upgradeable contracts without careful storage layout.
    // However, if we inherit ServiceRegistry, the storage slots append.
    // ServiceRegistry has 5 slots approx.
    // This adds stakingManager at the end. Should be safe for UUPS if new layout.
    
    function setStakingManager(address _stakingManager) external onlyRole(DEFAULT_ADMIN_ROLE) {
        stakingManager = StakingManager(_stakingManager);
    }
    
    // Override reportMalpractice to slash stake first
    function reportMalpractice(address user, string memory reason) external override {
        require(isActiveService[msg.sender], "Caller is not an active service");

        uint256 slashAmount = 10 * 10**18; // Default slash amount
        
        // Try slashing stake first
        if (address(stakingManager) != address(0)) {
            // Check stake
            uint256 staked = stakingManager.getStake(user);
            if (staked > 0) {
                 stakingManager.slash(user, slashAmount, msg.sender);
                 emit MalpracticeReported(msg.sender, user, string(abi.encodePacked(reason, " (Staked Slashed)")));
                 return;
            }
        }

        // Fallback to wallet slash if no stake (or keep original behavior)
        veritasToken.slash(user, slashAmount);
        emit MalpracticeReported(msg.sender, user, reason);
    }
}
