const { expect } = require("chai");
const { ethers, upgrades } = require("hardhat");

describe("LegacyIdentityBridge", function () {
  let veritasToken, trustID, serviceRegistry, bridge;
  let owner, oracle, user1, user2;

  beforeEach(async function () {
    [owner, oracle, user1, user2] = await ethers.getSigners();

    // 1. Deploy VeritasToken
    const VeritasToken = await ethers.getContractFactory("VeritasToken");
    veritasToken = await upgrades.deployProxy(VeritasToken, [], { initializer: "initialize" });

    // 2. Deploy ServiceRegistry
    const ServiceRegistry = await ethers.getContractFactory("ServiceRegistry");
    serviceRegistry = await upgrades.deployProxy(ServiceRegistry, [await veritasToken.getAddress()], { initializer: "initialize" });

    // 3. Deploy TrustID
    const TrustID = await ethers.getContractFactory("TrustID");
    trustID = await upgrades.deployProxy(TrustID, [await serviceRegistry.getAddress()], { initializer: "initialize" });

    // 4. Deploy LegacyIdentityBridge
    const Bridge = await ethers.getContractFactory("LegacyIdentityBridge");
    bridge = await upgrades.deployProxy(Bridge, [await trustID.getAddress()], { initializer: "initialize" });

    // 5. Setup Roles
    const ORACLE_ROLE = await bridge.ORACLE_ROLE();
    await bridge.grantRole(ORACLE_ROLE, oracle.address);

    // 6. Register Bridge in ServiceRegistry so it can call TrustID
    await serviceRegistry.registerService(await bridge.getAddress(), "Legacy Bridge");
  });

  it("Should link identity and boost score", async function () {
    const web2Id = "user@example.com";
    
    // Create signature: Hash(user1.address + web2Id) signed by Oracle
    const messageHash = ethers.solidityPackedKeccak256(["address", "string"], [user1.address, web2Id]);
    const messageHashBytes = ethers.getBytes(messageHash);
    const signature = await oracle.signMessage(messageHashBytes);

    // Call linkIdentity
    await bridge.connect(user1).linkIdentity(signature, web2Id);

    // Check state
    expect(await bridge.linkedIdentities(web2Id)).to.equal(user1.address);
    expect(await bridge.hasLinked(user1.address)).to.equal(true);

    // Check TrustID Score
    // Note: TrustID defaults to 0. Bridge adds 50.
    const score = await trustID.score(user1.address);
    expect(score).to.equal(50);
  });

  it("Should reject invalid signature", async function () {
    const web2Id = "user@example.com";
    
    // Signed by user2 (not oracle)
    const messageHash = ethers.solidityPackedKeccak256(["address", "string"], [user1.address, web2Id]);
    const messageHashBytes = ethers.getBytes(messageHash);
    const signature = await user2.signMessage(messageHashBytes);

    await expect(
      bridge.connect(user1).linkIdentity(signature, web2Id)
    ).to.be.revertedWith("Invalid signature from oracle");
  });

  it("Should reject if already linked", async function () {
    const web2Id = "user@example.com";
    const messageHash = ethers.solidityPackedKeccak256(["address", "string"], [user1.address, web2Id]);
    const messageHashBytes = ethers.getBytes(messageHash);
    const signature = await oracle.signMessage(messageHashBytes);

    await bridge.connect(user1).linkIdentity(signature, web2Id);

    await expect(
      bridge.connect(user1).linkIdentity(signature, "another@example.com")
    ).to.be.revertedWith("User already linked an identity");
  });
});
