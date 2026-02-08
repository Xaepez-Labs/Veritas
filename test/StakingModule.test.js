const { expect } = require("chai");
const { ethers, upgrades } = require("hardhat");

describe("Staking Module & Upgrades", function () {
  let VeritasToken, ServiceRegistry, ServiceRegistryV2, StakingManager;
  let veritasToken, serviceRegistry, stakingManager;
  let owner, app1, user1;

  beforeEach(async function () {
    [owner, app1, user1] = await ethers.getSigners();

    // 1. Deploy Core
    VeritasToken = await ethers.getContractFactory("VeritasToken");
    veritasToken = await upgrades.deployProxy(VeritasToken, [], { initializer: 'initialize' });
    
    ServiceRegistry = await ethers.getContractFactory("ServiceRegistry");
    serviceRegistry = await upgrades.deployProxy(ServiceRegistry, [await veritasToken.getAddress()], { initializer: 'initialize' });
    
    // Roles
    const MINTER_ROLE = await veritasToken.MINTER_ROLE();
    await veritasToken.grantRole(MINTER_ROLE, await serviceRegistry.getAddress());
    await veritasToken.grantRole(MINTER_ROLE, owner.address); // For test minting

    // Register App
    await serviceRegistry.registerService(app1.address, "App One");
  });

  it("Should allow staking and unstaking", async function () {
    // Deploy StakingManager
    StakingManager = await ethers.getContractFactory("StakingManager");
    stakingManager = await upgrades.deployProxy(StakingManager, [await veritasToken.getAddress()], { initializer: 'initialize' });

    // Mint tokens to user
    await veritasToken.mint(user1.address, ethers.parseEther("100"));
    
    // Approve and Stake
    await veritasToken.connect(user1).approve(await stakingManager.getAddress(), ethers.parseEther("50"));
    await stakingManager.connect(user1).stake(ethers.parseEther("50"));
    
    expect(await stakingManager.getStake(user1.address)).to.equal(ethers.parseEther("50"));
    expect(await veritasToken.balanceOf(user1.address)).to.equal(ethers.parseEther("50"));

    // Unstake
    await stakingManager.connect(user1).unstake(ethers.parseEther("20"));
    expect(await stakingManager.getStake(user1.address)).to.equal(ethers.parseEther("30"));
    expect(await veritasToken.balanceOf(user1.address)).to.equal(ethers.parseEther("70"));
  });

  it("Should slash stake via ServiceRegistryV2", async function () {
    // Deploy StakingManager
    StakingManager = await ethers.getContractFactory("StakingManager");
    stakingManager = await upgrades.deployProxy(StakingManager, [await veritasToken.getAddress()], { initializer: 'initialize' });
    
    // Grant MINTER_ROLE to StakingManager so it can burn (slash) tokens held by it
    // Wait, StakingManager calls `veritasToken.slash(address(this), amount)`. 
    // `slash` is `onlyRole(MINTER_ROLE)`.
    // So StakingManager needs MINTER_ROLE.
    const MINTER_ROLE = await veritasToken.MINTER_ROLE();
    await veritasToken.grantRole(MINTER_ROLE, await stakingManager.getAddress());

    // Upgrade ServiceRegistry to V2
    ServiceRegistryV2 = await ethers.getContractFactory("ServiceRegistryV2");
    const serviceRegistryV2 = await upgrades.upgradeProxy(await serviceRegistry.getAddress(), ServiceRegistryV2);
    
    // Link StakingManager
    await serviceRegistryV2.setStakingManager(await stakingManager.getAddress());
    
    // Grant SLASHER_ROLE to ServiceRegistryV2 on StakingManager
    const SLASHER_ROLE = await stakingManager.SLASHER_ROLE();
    await stakingManager.grantRole(SLASHER_ROLE, await serviceRegistryV2.getAddress());

    // User stakes
    await veritasToken.mint(user1.address, ethers.parseEther("100"));
    await veritasToken.connect(user1).approve(await stakingManager.getAddress(), ethers.parseEther("50"));
    await stakingManager.connect(user1).stake(ethers.parseEther("50"));

    // App reports malpractice
    await serviceRegistry.connect(app1).reportMalpractice(user1.address, "Bad Actor");
    
    // Expect slash (10 tokens default)
    expect(await stakingManager.getStake(user1.address)).to.equal(ethers.parseEther("40"));
  });
});
