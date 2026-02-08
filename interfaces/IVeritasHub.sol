// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

// This is the "Plug" we will give to the other projects later.
interface IVeritasHub {
    function updateReputation(address user, int256 change) external;
    function slashStake(address user, uint256 amount) external;
    function isVerified(address user) external view returns (bool);
}
