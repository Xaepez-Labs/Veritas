const { ethers, upgrades } = require("hardhat");
const fs = require("fs");

async function main() {
  const [deployer, service, user] = await ethers.getSigners();
  console.log("Simulating events with account:", deployer.address);

  // Deploy Contracts (re-deploying for simulation)
  const VeritasToken = await ethers.getContractFactory("VeritasToken");
  const veritasToken = await upgrades.deployProxy(VeritasToken, [], { initializer: 'initialize' });
  await veritasToken.waitForDeployment();
  console.log("VeritasToken deployed to:", await veritasToken.getAddress());

  const ServiceRegistry = await ethers.getContractFactory("ServiceRegistry");
  const serviceRegistry = await upgrades.deployProxy(ServiceRegistry, [await veritasToken.getAddress()], { initializer: 'initialize' });
  await serviceRegistry.waitForDeployment();
  console.log("ServiceRegistry deployed to:", await serviceRegistry.getAddress());

  const TrustID = await ethers.getContractFactory("TrustID");
  const trustID = await upgrades.deployProxy(TrustID, [await serviceRegistry.getAddress()], { initializer: 'initialize' });
  await trustID.waitForDeployment();
  console.log("TrustID deployed to:", await trustID.getAddress());

  // Setup Permissions
  const MINTER_ROLE = await veritasToken.MINTER_ROLE();
  await veritasToken.grantRole(MINTER_ROLE, await serviceRegistry.getAddress());
  await veritasToken.mint(user.address, ethers.parseEther("100"));

  // Deploy StakingManager
  const StakingManager = await ethers.getContractFactory("StakingManager");
  const stakingManager = await upgrades.deployProxy(StakingManager, [await veritasToken.getAddress()], { initializer: 'initialize' });
  await stakingManager.waitForDeployment();
  console.log("StakingManager deployed to:", await stakingManager.getAddress());
  
  // Link StakingManager to RegistryV2 (simulate upgrade)
  // For simulation simplicity, we just assume ServiceRegistry is V2 compatible or we upgrade it here.
  // Upgrading ServiceRegistry:
  const ServiceRegistryV2 = await ethers.getContractFactory("ServiceRegistryV2");
  const serviceRegistryV2 = await upgrades.upgradeProxy(await serviceRegistry.getAddress(), ServiceRegistryV2);
  await serviceRegistryV2.setStakingManager(await stakingManager.getAddress());
  
  // Grant roles
  await veritasToken.grantRole(MINTER_ROLE, await stakingManager.getAddress()); // For burning
  const SLASHER_ROLE = await stakingManager.SLASHER_ROLE();
  await stakingManager.grantRole(SLASHER_ROLE, await serviceRegistryV2.getAddress());

  // Deploy ScienceLab
  const ScienceLab = await ethers.getContractFactory("ScienceLab");
  const scienceLab = await upgrades.deployProxy(ScienceLab, [await trustID.getAddress(), await serviceRegistryV2.getAddress()], { initializer: 'initialize' });
  await scienceLab.waitForDeployment();
  console.log("ScienceLab deployed to:", await scienceLab.getAddress());

  // Register ScienceLab
  await serviceRegistryV2.registerService(await scienceLab.getAddress(), "Science Lab Alpha");

  // Deploy Governance
  const Governance = await ethers.getContractFactory("Governance");
  const governance = await upgrades.deployProxy(Governance, [await stakingManager.getAddress()], { initializer: 'initialize' });
  await governance.waitForDeployment();
  console.log("Governance deployed to:", await governance.getAddress());

  // Grant Governance Role
  const GOVERNANCE_ROLE = await serviceRegistry.GOVERNANCE_ROLE();
  await serviceRegistryV2.grantRole(GOVERNANCE_ROLE, await governance.getAddress());

  // Save addresses for Indexer
  const config = {
    VeritasToken: await veritasToken.getAddress(),
    ServiceRegistry: await serviceRegistry.getAddress(),
    TrustID: await trustID.getAddress(),
    StakingManager: await stakingManager.getAddress(),
    ScienceLab: await scienceLab.getAddress(),
    Governance: await governance.getAddress()
  };
  
  // Ensure indexer dir exists
  if (!fs.existsSync("indexer")) {
      fs.mkdirSync("indexer");
  }
  fs.writeFileSync("indexer/config.json", JSON.stringify(config, null, 2));

  // --- Emit Events ---

  // 1. Register Service
  console.log("Registering service...");
  await serviceRegistry.registerService(service.address, "Simulation Service");

  // 2. Modify Score
  console.log("Modifying score...");
  await trustID.connect(service).modifyScore(user.address, 50);

  // 3. Report Malpractice
  console.log("Reporting malpractice...");
  await serviceRegistry.connect(service).reportMalpractice(user.address, "Simulation Bad Behavior");

  // 4. Submit Paper (Need reputation)
  console.log("Submitting paper...");
  // Boost user score first
  await trustID.connect(service).modifyScore(user.address, 20); // Total now higher
  await scienceLab.connect(user).submitPaper("QmSimulationHash123");

  // 5. Create Governance Proposal
  console.log("Creating proposal...");
  // Use deployer (who has stake? No, user has stake)
  // Let's stake some for user if not enough
  await veritasToken.connect(deployer).mint(user.address, ethers.parseEther("200"));
  await veritasToken.connect(user).approve(await stakingManager.getAddress(), ethers.parseEther("200"));
  await stakingManager.connect(user).stake(ethers.parseEther("150"));
  
  const calldata = serviceRegistry.interface.encodeFunctionData("registerService", [deployer.address, "Gov Service"]);
  await governance.connect(user).propose(await serviceRegistry.getAddress(), calldata, "Add Gov Service");

  console.log("Simulation complete.");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
