const { expect } = require("chai");
const { ethers, upgrades } = require("hardhat");

describe("MediaNode", function () {
  let veritasToken, serviceRegistry, trustID, mediaNode;
  let owner, voter1, voter2, submitter;

  beforeEach(async function () {
    [owner, voter1, voter2, submitter] = await ethers.getSigners();

    // Deploy Stack
    const VeritasToken = await ethers.getContractFactory("VeritasToken");
    veritasToken = await upgrades.deployProxy(VeritasToken, [], { initializer: "initialize" });

    const ServiceRegistry = await ethers.getContractFactory("ServiceRegistry");
    serviceRegistry = await upgrades.deployProxy(ServiceRegistry, [await veritasToken.getAddress()], { initializer: "initialize" });

    const TrustID = await ethers.getContractFactory("TrustID");
    trustID = await upgrades.deployProxy(TrustID, [await serviceRegistry.getAddress()], { initializer: "initialize" });

    const MediaNode = await ethers.getContractFactory("MediaNode");
    mediaNode = await upgrades.deployProxy(MediaNode, [await trustID.getAddress()], { initializer: "initialize" });

    // Setup Reputation
    // Register owner as service to modify scores
    const GOVERNANCE_ROLE = await serviceRegistry.GOVERNANCE_ROLE();
    await serviceRegistry.registerService(owner.address, "Test Admin");

    // Give voters score > 20
    await trustID.modifyScore(voter1.address, 30);
    await trustID.modifyScore(voter2.address, 30);
  });

  it("Should allow registering content", async function () {
    await expect(mediaNode.connect(submitter).registerContent("http://fake.news"))
      .to.emit(mediaNode, "ContentRegistered")
      .withArgs(0, submitter.address, "http://fake.news");
      
    const content = await mediaNode.contents(0);
    expect(content.url).to.equal("http://fake.news");
  });

  it("Should allow voting with sufficient reputation", async function () {
    await mediaNode.connect(submitter).registerContent("http://real.news");
    
    await expect(mediaNode.connect(voter1).voteContent(0, true))
      .to.emit(mediaNode, "VoteCast")
      .withArgs(0, voter1.address, true);
      
    const content = await mediaNode.contents(0);
    expect(content.trueVotes).to.equal(1);
  });

  it("Should revert voting with low reputation", async function () {
    await mediaNode.connect(submitter).registerContent("http://real.news");
    
    // Submitter has 0 score
    await expect(mediaNode.connect(submitter).voteContent(0, true))
      .to.be.revertedWith("Insufficient reputation");
  });
  
  it("Should reach consensus and verify", async function () {
    await mediaNode.connect(submitter).registerContent("http://verified.news");
    
    // Vote 1
    await mediaNode.connect(voter1).voteContent(0, true);
    
    // Vote 2 (Consensus is 2)
    await expect(mediaNode.connect(voter2).voteContent(0, true))
      .to.emit(mediaNode, "ContentVerified")
      .withArgs(0, true);
      
    const content = await mediaNode.contents(0);
    expect(content.verified).to.be.true;
  });
});
