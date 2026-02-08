const { expect } = require("chai");
const { ethers, upgrades } = require("hardhat");

describe("Science Lab Integration", function () {
  let VeritasToken, ServiceRegistry, TrustID, ScienceLab;
  let veritasToken, serviceRegistry, trustID, scienceLab;
  let owner, researcher, user1;

  beforeEach(async function () {
    [owner, researcher, user1] = await ethers.getSigners();

    // 1. Deploy Core
    VeritasToken = await ethers.getContractFactory("VeritasToken");
    veritasToken = await upgrades.deployProxy(VeritasToken, [], { initializer: 'initialize' });
    
    ServiceRegistry = await ethers.getContractFactory("ServiceRegistry");
    serviceRegistry = await upgrades.deployProxy(ServiceRegistry, [await veritasToken.getAddress()], { initializer: 'initialize' });
    
    TrustID = await ethers.getContractFactory("TrustID");
    trustID = await upgrades.deployProxy(TrustID, [await serviceRegistry.getAddress()], { initializer: 'initialize' });

    // Roles
    const MINTER_ROLE = await veritasToken.MINTER_ROLE();
    await veritasToken.grantRole(MINTER_ROLE, await serviceRegistry.getAddress());
    await veritasToken.grantRole(MINTER_ROLE, owner.address);

    // Deploy ScienceLab
    ScienceLab = await ethers.getContractFactory("ScienceLab");
    scienceLab = await upgrades.deployProxy(ScienceLab, [await trustID.getAddress(), await serviceRegistry.getAddress()], { initializer: 'initialize' });

    // Register ScienceLab as a Service
    await serviceRegistry.registerService(await scienceLab.getAddress(), "Veritas Science Lab");
  });

  it("Should prevent low reputation user from submitting paper", async function () {
    await expect(
        scienceLab.connect(researcher).submitPaper("QmHash...")
    ).to.be.revertedWith("Insufficient reputation to publish");
  });

  it("Should allow high reputation user to submit paper", async function () {
    // Give researcher reputation (Owner acts as a service to boost score)
    // First register owner as a service temporarily or use a mock service
    // Or simpler: owner is GOVERNANCE, registers itself as service
    await serviceRegistry.registerService(owner.address, "Admin Service");
    
    // Boost score (Need 10)
    await trustID.modifyScore(researcher.address, 10);
    
    await expect(scienceLab.connect(researcher).submitPaper("QmHash..."))
        .to.emit(scienceLab, "PaperSubmitted")
        .withArgs(researcher.address, "QmHash...");
  });

  it("Should allow ScienceLab to report malpractice", async function () {
    // Researcher has tokens
    await veritasToken.mint(researcher.address, ethers.parseEther("100"));
    
    // ScienceLab reports plagiarism
    // Trigger via user1 reporting researcher
    await scienceLab.connect(user1).reportPlagiarism(researcher.address);
    
    // Check slash (default 10 tokens)
    expect(await veritasToken.balanceOf(researcher.address)).to.equal(ethers.parseEther("90"));
  });
});
