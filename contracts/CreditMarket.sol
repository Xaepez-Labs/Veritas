// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts-upgradeable/access/AccessControlUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/utils/ReentrancyGuardUpgradeable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

interface ITrustID {
    function score(address user) external view returns (int256);
}

contract CreditMarket is Initializable, AccessControlUpgradeable, UUPSUpgradeable, ReentrancyGuardUpgradeable {
    bytes32 public constant UPGRADER_ROLE = keccak256("UPGRADER_ROLE");

    IERC20 public veritasToken;
    ITrustID public trustID;

    // Mapping of user address to collateral (ETH amount)
    mapping(address => uint256) public collateral;
    // Mapping of user address to debt (VERITAS amount)
    mapping(address => uint256) public debt;

    // Simulated Oracle: 1 ETH = 1000 VERITAS
    uint256 public constant ETH_PRICE_IN_TOKEN = 1000;

    event CollateralDeposited(address indexed user, uint256 amount);
    event CollateralWithdrawn(address indexed user, uint256 amount);
    event LoanTaken(address indexed user, uint256 amount);
    event Repayment(address indexed user, uint256 amount);

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    function initialize(address _veritasToken, address _trustID) public initializer {
        __AccessControl_init();
        __UUPSUpgradeable_init();
        __ReentrancyGuard_init();

        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(UPGRADER_ROLE, msg.sender);

        veritasToken = IERC20(_veritasToken);
        trustID = ITrustID(_trustID);
    }

    function depositETH() external payable nonReentrant {
        require(msg.value > 0, "Must send ETH");
        collateral[msg.sender] += msg.value;
        emit CollateralDeposited(msg.sender, msg.value);
    }

    function getMaxBorrow(address user) public view returns (uint256) {
        int256 score = trustID.score(user);
        uint256 ethValueInToken = collateral[user] * ETH_PRICE_IN_TOKEN;
        
        uint256 ltv = 50; // Base 50%
        if (score >= 80) {
            ltv = 90;
        } else if (score >= 50) {
            ltv = 75;
        } else if (score >= 20) {
            ltv = 60;
        }
        
        return (ethValueInToken * ltv) / 100;
    }

    function borrow(uint256 amount) external nonReentrant {
        uint256 maxBorrow = getMaxBorrow(msg.sender);
        require(debt[msg.sender] + amount <= maxBorrow, "Exceeds LTV limit");
        
        debt[msg.sender] += amount;
        require(veritasToken.transfer(msg.sender, amount), "Transfer failed");
        
        emit LoanTaken(msg.sender, amount);
    }

    function repay(uint256 amount) external nonReentrant {
        require(debt[msg.sender] >= amount, "Overpayment");
        
        debt[msg.sender] -= amount;
        require(veritasToken.transferFrom(msg.sender, address(this), amount), "Transfer failed");
        
        emit Repayment(msg.sender, amount);
    }

    function withdrawETH(uint256 amount) external nonReentrant {
        require(collateral[msg.sender] >= amount, "Insufficient collateral");
        
        uint256 remainingCollateral = collateral[msg.sender] - amount;
        
        int256 score = trustID.score(msg.sender);
        uint256 ltv = 50;
        if (score >= 80) ltv = 90;
        else if (score >= 50) ltv = 75;
        else if (score >= 20) ltv = 60;

        uint256 maxDebt = (remainingCollateral * ETH_PRICE_IN_TOKEN * ltv) / 100;
        require(debt[msg.sender] <= maxDebt, "Withdrawal would breach LTV");

        collateral[msg.sender] -= amount;
        (bool success, ) = msg.sender.call{value: amount}("");
        require(success, "ETH transfer failed");
        
        emit CollateralWithdrawn(msg.sender, amount);
    }

    function _authorizeUpgrade(address newImplementation) internal override onlyRole(UPGRADER_ROLE) {}
    
    receive() external payable {
        collateral[msg.sender] += msg.value;
        emit CollateralDeposited(msg.sender, msg.value);
    }
}
