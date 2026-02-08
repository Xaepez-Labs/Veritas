// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IStakingManager {
    event Staked(address indexed user, uint256 amount);
    event Unstaked(address indexed user, uint256 amount);
    event StakeSlashed(address indexed user, uint256 amount, address indexed reporter);

    function stake(uint256 amount) external;
    function unstake(uint256 amount) external;
    function slash(address user, uint256 amount, address reporter) external;
    function getStake(address user) external view returns (uint256);
}
