const { expect } = require("chai");
const { ethers, upgrades } = require("hardhat");

describe("ArbitrationCourt", function () {
  let veritasToken, serviceRegistry, trustID, arbitration;
  let owner, juror1, juror2, juror3, plaintiff, defendant;

  beforeEach(async function () {
    [owner, juror1, juror2, juror3, plaintiff, defendant] = await ethers.getSigners();

    // Deploy Stack
    const VeritasToken = await ethers.getContractFactory("VeritasToken");
    veritasToken = await upgrades.deployProxy(VeritasToken, [], { initializer: "initialize" });

    const ServiceRegistry = await ethers.getContractFactory("ServiceRegistry");
    serviceRegistry = await upgrades.deployProxy(ServiceRegistry, [await veritasToken.getAddress()], { initializer: "initialize" });

    const TrustID = await ethers.getContractFactory("TrustID");
    trustID = await upgrades.deployProxy(TrustID, [await serviceRegistry.getAddress()], { initializer: "initialize" });

    const ArbitrationCourt = await ethers.getContractFactory("ArbitrationCourt");
    arbitration = await upgrades.deployProxy(ArbitrationCourt, [await veritasToken.getAddress(), await trustID.getAddress()], { initializer: "initialize" });

    // Setup Reputation
    const GOVERNANCE_ROLE = await serviceRegistry.GOVERNANCE_ROLE();
    await serviceRegistry.registerService(owner.address, "Test Admin");

    await trustID.modifyScore(juror1.address, 60);
    await trustID.modifyScore(juror2.address, 60);
    await trustID.modifyScore(juror3.address, 60);

    // Fund Plaintiff
    const MINTER_ROLE = await veritasToken.MINTER_ROLE();
    await veritasToken.grantRole(MINTER_ROLE, owner.address); // Make sure owner can mint
    await veritasToken.mint(plaintiff.address, ethers.parseEther("100"));
    await veritasToken.connect(plaintiff).approve(await arbitration.getAddress(), ethers.parseEther("100"));
  });

  it("Should allow creating a dispute", async function () {
    await expect(arbitration.connect(plaintiff).createDispute(defendant.address, "EvidenceURL"))
      .to.emit(arbitration, "DisputeCreated")
      .withArgs(0, plaintiff.address, defendant.address);
      
    const dispute = await arbitration.disputes(0);
    expect(dispute.plaintiff).to.equal(plaintiff.address);
  });

  it("Should resolve dispute after votes", async function () {
    await arbitration.connect(plaintiff).createDispute(defendant.address, "EvidenceURL");
    
    // Vote 1 (Plaintiff Wins = 2)
    await arbitration.connect(juror1).vote(0, 2);
    
    // Vote 2 (Plaintiff Wins = 2)
    await arbitration.connect(juror2).vote(0, 2);
    
    // Vote 3 (Refused = 1) -> Triggers resolution
    await expect(arbitration.connect(juror3).vote(0, 1))
      .to.emit(arbitration, "DisputeResolved")
      .withArgs(0, 2); // Ruling 2 wins
      
    const dispute = await arbitration.disputes(0);
    expect(dispute.ruling).to.equal(2n);
  });

  it("Should revert if juror low score", async function () {
    await arbitration.connect(plaintiff).createDispute(defendant.address, "EvidenceURL");
    
    await expect(arbitration.connect(defendant).vote(0, 1)) // Defendant has 0 score
      .to.be.revertedWith("Insufficient reputation");
  });
});
