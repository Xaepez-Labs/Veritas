const { expect } = require("chai");
const { ethers, upgrades } = require("hardhat");

describe("Veritas Core Protocol", function () {
  let VeritasToken, ServiceRegistry, TrustID;
  let veritasToken, serviceRegistry, trustID;
  let owner, app1, app2, user1, user2;

  beforeEach(async function () {
    [owner, app1, app2, user1, user2] = await ethers.getSigners();

    // Deploy VeritasToken
    VeritasToken = await ethers.getContractFactory("VeritasToken");
    veritasToken = await upgrades.deployProxy(VeritasToken, [], { initializer: 'initialize' });
    await veritasToken.waitForDeployment();

    // Deploy ServiceRegistry
    ServiceRegistry = await ethers.getContractFactory("ServiceRegistry");
    serviceRegistry = await upgrades.deployProxy(ServiceRegistry, [await veritasToken.getAddress()], { initializer: 'initialize' });
    await serviceRegistry.waitForDeployment();

    // Deploy TrustID
    TrustID = await ethers.getContractFactory("TrustID");
    trustID = await upgrades.deployProxy(TrustID, [await serviceRegistry.getAddress()], { initializer: 'initialize' });
    await trustID.waitForDeployment();

    // Setup Roles
    const MINTER_ROLE = await veritasToken.MINTER_ROLE();
    // Grant MINTER_ROLE to ServiceRegistry so it can slash (burn) tokens?
    // Wait, slashing is burning. But does ServiceRegistry call slash directly?
    // ServiceRegistry calls `veritasToken.slash(user, amount)`.
    // So ServiceRegistry needs MINTER_ROLE on VeritasToken.
    // Wait, the code I wrote for VeritasToken allows MINTER_ROLE to call slash (which calls _burn).
    await veritasToken.grantRole(MINTER_ROLE, await serviceRegistry.getAddress());
    
    // Also give owner MINTER_ROLE for testing minting
    await veritasToken.grantRole(MINTER_ROLE, owner.address);

    // Initial Mint to User1
    await veritasToken.mint(user1.address, ethers.parseEther("100"));
  });

  it("Should allow registering a service", async function () {
    const GOVERNANCE_ROLE = await serviceRegistry.GOVERNANCE_ROLE();
    // Register app1
    await serviceRegistry.registerService(app1.address, "App One");
    expect(await serviceRegistry.isActiveService(app1.address)).to.be.true;
    expect(await serviceRegistry.serviceNames(app1.address)).to.equal("App One");
  });

  it("Should prevent non-governance from registering a service", async function () {
    await expect(
      serviceRegistry.connect(user1).registerService(app2.address, "App Two")
    ).to.be.reverted; // AccessControl revert
  });

  it("Should allow authorized apps to modify reputation", async function () {
    // Register app1
    await serviceRegistry.registerService(app1.address, "App One");

    // App1 modifies score of user1
    await trustID.connect(app1).modifyScore(user1.address, 10);
    expect(await trustID.score(user1.address)).to.equal(10);

    // Check if ID was minted
    expect(await trustID.balanceOf(user1.address)).to.equal(1);
    
    // Modify again
    await trustID.connect(app1).modifyScore(user1.address, -5);
    expect(await trustID.score(user1.address)).to.equal(5);
  });

  it("Should prevent unauthorized apps from modifying reputation", async function () {
    await expect(
      trustID.connect(app2).modifyScore(user1.address, 10)
    ).to.be.revertedWith("Caller is not a registered service");
  });

  it("Should allow authorized apps to report malpractice (slashing)", async function () {
    // Register app1
    await serviceRegistry.registerService(app1.address, "App One");

    const initialBalance = await veritasToken.balanceOf(user1.address);
    const slashAmount = ethers.parseEther("10"); // 10 tokens

    // App1 reports malpractice
    await serviceRegistry.connect(app1).reportMalpractice(user1.address, "Cheating");

    const finalBalance = await veritasToken.balanceOf(user1.address);
    expect(finalBalance).to.equal(initialBalance - slashAmount);
  });
  
  it("Should prevent unauthorized apps from reporting malpractice", async function () {
      await expect(
          serviceRegistry.connect(app2).reportMalpractice(user1.address, "Cheating")
      ).to.be.revertedWith("Caller is not an active service");
  });

  it("Should prevent TrustID transfer (Soulbound)", async function () {
    // Register app1 and mint ID to user1
    await serviceRegistry.registerService(app1.address, "App One");
    await trustID.connect(app1).modifyScore(user1.address, 10);
    
    // User1 tries to transfer to User2
    // tokenId is likely the address converted to uint256 as per my implementation
    const tokenId = BigInt(user1.address);
    
    await expect(
      trustID.connect(user1).transferFrom(user1.address, user2.address, tokenId)
    ).to.be.revertedWith("TrustID: Soulbound token, transfer not allowed");
  });

  it("Should verify upgradeability of VeritasToken", async function () {
      const VeritasTokenV2 = await ethers.getContractFactory("VeritasToken"); // Same contract for test, usually different
      const upgraded = await upgrades.upgradeProxy(await veritasToken.getAddress(), VeritasTokenV2);
      expect(await upgraded.getAddress()).to.equal(await veritasToken.getAddress());
  });
});
