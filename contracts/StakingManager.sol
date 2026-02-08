// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts-upgradeable/access/AccessControlUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/utils/ReentrancyGuardUpgradeable.sol";
import "./VeritasToken.sol"; 

contract StakingManager is Initializable, AccessControlUpgradeable, UUPSUpgradeable, ReentrancyGuardUpgradeable {
    bytes32 public constant UPGRADER_ROLE = keccak256("UPGRADER_ROLE");
    bytes32 public constant SLASHER_ROLE = keccak256("SLASHER_ROLE");

    VeritasToken public veritasToken;
    mapping(address => uint256) public stakes;
    uint256 public totalStaked;

    event Staked(address indexed user, uint256 amount);
    event Unstaked(address indexed user, uint256 amount);
    event StakeSlashed(address indexed user, uint256 amount, address indexed reporter);

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    function initialize(address _veritasToken) public initializer {
        __AccessControl_init();
        __UUPSUpgradeable_init();
        __ReentrancyGuard_init();

        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(UPGRADER_ROLE, msg.sender);
        
        veritasToken = VeritasToken(_veritasToken);
    }

    function stake(uint256 amount) external nonReentrant {
        require(amount > 0, "Cannot stake 0");
        // User must approve transfer first
        veritasToken.transferFrom(msg.sender, address(this), amount);
        stakes[msg.sender] += amount;
        totalStaked += amount;
        emit Staked(msg.sender, amount);
    }

    function unstake(uint256 amount) external nonReentrant {
        require(amount > 0, "Cannot unstake 0");
        require(stakes[msg.sender] >= amount, "Insufficient stake");
        
        stakes[msg.sender] -= amount;
        totalStaked -= amount;
        veritasToken.transfer(msg.sender, amount);
        emit Unstaked(msg.sender, amount);
    }

    function slash(address user, uint256 amount, address reporter) external onlyRole(SLASHER_ROLE) nonReentrant {
        uint256 currentStake = stakes[user];
        uint256 actualBurn = amount > currentStake ? currentStake : amount;
        
        if (actualBurn > 0) {
            stakes[user] -= actualBurn;
            totalStaked -= actualBurn;
            
            // To burn, we need to call veritasToken.slash? 
            // OR if veritasToken.burn is public?
            // VeritasToken.slash is only MINTER_ROLE.
            // But StakingManager holds the tokens. It can just burn them if it has burn access?
            // Actually, `VeritasToken` inherits `ERC20Burnable`? No, I checked before it inherits `ERC20Upgradeable`.
            // I implemented `slash` in VeritasToken which calls `_burn`.
            // If StakingManager holds the tokens, it can just send them to 0x0 (not ideal) or call a burn function.
            // Since `VeritasToken` has `slash` restricted to `MINTER_ROLE`, `StakingManager` needs `MINTER_ROLE` to burn tokens?
            // Alternatively, `StakingManager` transfers tokens to a dead address.
            // Better: Give `StakingManager` the `MINTER_ROLE` on `VeritasToken` so it can burn the slashed tokens.
            
            veritasToken.slash(address(this), actualBurn); // Burn from own balance
            emit StakeSlashed(user, actualBurn, reporter);
        }
    }
    
    function getStake(address user) external view returns (uint256) {
        return stakes[user];
    }

    function _authorizeUpgrade(address newImplementation) internal override onlyRole(UPGRADER_ROLE) {}
}
