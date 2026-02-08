const { expect } = require("chai");
const { ethers, upgrades } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

describe("Governance Module", function () {
  let VeritasToken, ServiceRegistry, Governance, StakingManager;
  let veritasToken, serviceRegistry, governance, stakingManager;
  let owner, proposer, voter1, voter2, newService;

  beforeEach(async function () {
    [owner, proposer, voter1, voter2, newService] = await ethers.getSigners();

    // 1. Deploy Core
    VeritasToken = await ethers.getContractFactory("VeritasToken");
    veritasToken = await upgrades.deployProxy(VeritasToken, [], { initializer: 'initialize' });
    
    ServiceRegistry = await ethers.getContractFactory("ServiceRegistry");
    serviceRegistry = await upgrades.deployProxy(ServiceRegistry, [await veritasToken.getAddress()], { initializer: 'initialize' });
    
    StakingManager = await ethers.getContractFactory("StakingManager");
    stakingManager = await upgrades.deployProxy(StakingManager, [await veritasToken.getAddress()], { initializer: 'initialize' });

    // Roles
    const MINTER_ROLE = await veritasToken.MINTER_ROLE();
    await veritasToken.grantRole(MINTER_ROLE, owner.address);

    // 2. Deploy Governance
    Governance = await ethers.getContractFactory("Governance");
    governance = await upgrades.deployProxy(Governance, [await stakingManager.getAddress()], { initializer: 'initialize' });

    // 3. Grant Governance Role to Governance Contract
    const GOVERNANCE_ROLE = await serviceRegistry.GOVERNANCE_ROLE();
    await serviceRegistry.grantRole(GOVERNANCE_ROLE, await governance.getAddress());

    // 4. Setup Stakes (Voting Power)
    // Proposer needs 100 tokens
    await veritasToken.mint(proposer.address, ethers.parseEther("200"));
    await veritasToken.connect(proposer).approve(await stakingManager.getAddress(), ethers.parseEther("200"));
    await stakingManager.connect(proposer).stake(ethers.parseEther("100")); // Stake 100

    // Voter1 needs tokens
    await veritasToken.mint(voter1.address, ethers.parseEther("50"));
    await veritasToken.connect(voter1).approve(await stakingManager.getAddress(), ethers.parseEther("50"));
    await stakingManager.connect(voter1).stake(ethers.parseEther("50")); // Stake 50
  });

  it("Should allow creating a proposal", async function () {
    const calldata = serviceRegistry.interface.encodeFunctionData("registerService", [newService.address, "New DAO Service"]);
    
    await expect(governance.connect(proposer).propose(await serviceRegistry.getAddress(), calldata, "Add Service"))
        .to.emit(governance, "ProposalCreated")
        .withArgs(1, proposer.address, await serviceRegistry.getAddress(), "Add Service");
  });

  it("Should execute a successful proposal", async function () {
    // Create Proposal
    const calldata = serviceRegistry.interface.encodeFunctionData("registerService", [newService.address, "New DAO Service"]);
    await governance.connect(proposer).propose(await serviceRegistry.getAddress(), calldata, "Add Service");

    // Vote
    await governance.connect(proposer).vote(1, true); // 100 votes
    await governance.connect(voter1).vote(1, true);   // 50 votes

    // Time Travel
    await time.increase(3 * 24 * 60 * 60 + 1); // 3 days + 1 sec

    // Execute
    await expect(governance.connect(owner).execute(1))
        .to.emit(governance, "ProposalExecuted")
        .withArgs(1);

    // Verify Effect
    expect(await serviceRegistry.isActiveService(newService.address)).to.be.true;
    expect(await serviceRegistry.serviceNames(newService.address)).to.equal("New DAO Service");
  });
  
  it("Should fail if voting failed", async function () {
    const calldata = serviceRegistry.interface.encodeFunctionData("registerService", [newService.address, "Bad Service"]);
    await governance.connect(proposer).propose(await serviceRegistry.getAddress(), calldata, "Add Bad Service");

    // Proposer votes NO (accidentally or intentional)
    await governance.connect(proposer).vote(1, false);

    await time.increase(3 * 24 * 60 * 60 + 1);

    await expect(governance.connect(owner).execute(1))
        .to.be.revertedWith("Proposal failed");
  });
});
