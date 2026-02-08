const { ethers, upgrades } = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  const [deployer, service, user] = await ethers.getSigners();
  console.log("Deploying Veritas Core with Lending...");

  // 1. Deploy VeritasToken
  const VeritasToken = await ethers.getContractFactory("VeritasToken");
  const veritasToken = await upgrades.deployProxy(VeritasToken, [], { initializer: 'initialize' });
  await veritasToken.waitForDeployment();
  const tokenAddress = await veritasToken.getAddress();
  console.log("VeritasToken deployed to:", tokenAddress);

  // 2. Deploy ServiceRegistry
  const ServiceRegistry = await ethers.getContractFactory("ServiceRegistry");
  const serviceRegistry = await upgrades.deployProxy(ServiceRegistry, [tokenAddress], { initializer: 'initialize' });
  await serviceRegistry.waitForDeployment();
  const registryAddress = await serviceRegistry.getAddress();
  console.log("ServiceRegistry deployed to:", registryAddress);

  // 3. Deploy TrustID
  const TrustID = await ethers.getContractFactory("TrustID");
  const trustID = await upgrades.deployProxy(TrustID, [registryAddress], { initializer: 'initialize' });
  await trustID.waitForDeployment();
  const trustIDAddress = await trustID.getAddress();
  console.log("TrustID deployed to:", trustIDAddress);

  // 4. Setup Permissions for Core
  const MINTER_ROLE = await veritasToken.MINTER_ROLE();
  await veritasToken.grantRole(MINTER_ROLE, registryAddress);

  // 5. Deploy StakingManager
  const StakingManager = await ethers.getContractFactory("StakingManager");
  const stakingManager = await upgrades.deployProxy(StakingManager, [tokenAddress], { initializer: 'initialize' });
  await stakingManager.waitForDeployment();
  const stakingAddress = await stakingManager.getAddress();
  console.log("StakingManager deployed to:", stakingAddress);
  
  // Upgrade ServiceRegistry to V2 and link StakingManager
  const ServiceRegistryV2 = await ethers.getContractFactory("ServiceRegistryV2");
  const serviceRegistryV2 = await upgrades.upgradeProxy(registryAddress, ServiceRegistryV2);
  await serviceRegistryV2.setStakingManager(stakingAddress);
  
  // Grant roles for Staking
  await veritasToken.grantRole(MINTER_ROLE, stakingAddress); 
  const SLASHER_ROLE = await stakingManager.SLASHER_ROLE();
  await stakingManager.grantRole(SLASHER_ROLE, registryAddress);

  // 6. Deploy ScienceLab
  const ScienceLab = await ethers.getContractFactory("ScienceLab");
  const scienceLab = await upgrades.deployProxy(ScienceLab, [trustIDAddress, registryAddress], { initializer: 'initialize' });
  await scienceLab.waitForDeployment();
  const scienceAddress = await scienceLab.getAddress();
  console.log("ScienceLab deployed to:", scienceAddress);

  await serviceRegistry.registerService(scienceAddress, "Science Lab Alpha");

  // 7. Deploy Governance
  const Governance = await ethers.getContractFactory("Governance");
  const governance = await upgrades.deployProxy(Governance, [stakingAddress], { initializer: 'initialize' });
  await governance.waitForDeployment();
  const governanceAddress = await governance.getAddress();
  console.log("Governance deployed to:", governanceAddress);

  const GOVERNANCE_ROLE = await serviceRegistry.GOVERNANCE_ROLE();
  await serviceRegistry.grantRole(GOVERNANCE_ROLE, governanceAddress);

  // 8. Deploy LegacyIdentityBridge
  const LegacyIdentityBridge = await ethers.getContractFactory("LegacyIdentityBridge");
  const bridge = await upgrades.deployProxy(LegacyIdentityBridge, [trustIDAddress], { initializer: 'initialize' });
  await bridge.waitForDeployment();
  const bridgeAddress = await bridge.getAddress();
  console.log("LegacyIdentityBridge deployed to:", bridgeAddress);

  const ORACLE_ROLE = await bridge.ORACLE_ROLE();
  await bridge.grantRole(ORACLE_ROLE, deployer.address);
  
  await serviceRegistry.registerService(bridgeAddress, "Legacy Bridge");

  // 9. Deploy MediaNode
  const MediaNode = await ethers.getContractFactory("MediaNode");
  const mediaNode = await upgrades.deployProxy(MediaNode, [trustIDAddress], { initializer: 'initialize' });
  await mediaNode.waitForDeployment();
  const mediaAddress = await mediaNode.getAddress();
  console.log("MediaNode deployed to:", mediaAddress);
  
  await serviceRegistry.registerService(mediaAddress, "Media Node Alpha");

  // 10. Deploy ArbitrationCourt
  const ArbitrationCourt = await ethers.getContractFactory("ArbitrationCourt");
  const arbitrationCourt = await upgrades.deployProxy(ArbitrationCourt, [tokenAddress, trustIDAddress], { initializer: 'initialize' });
  await arbitrationCourt.waitForDeployment();
  const arbitrationAddress = await arbitrationCourt.getAddress();
  console.log("ArbitrationCourt deployed to:", arbitrationAddress);
  
  await serviceRegistry.registerService(arbitrationAddress, "Arbitration Court");

  // 11. Deploy CreditMarket (NEW)
  const CreditMarket = await ethers.getContractFactory("CreditMarket");
  const creditMarket = await upgrades.deployProxy(CreditMarket, [tokenAddress, trustIDAddress], { initializer: 'initialize' });
  await creditMarket.waitForDeployment();
  const creditAddress = await creditMarket.getAddress();
  console.log("CreditMarket deployed to:", creditAddress);

  // Fund Credit Market (Mint 100,000 VERITAS to it)
  await veritasToken.mint(creditAddress, ethers.parseEther("100000"));
  
  await serviceRegistry.registerService(creditAddress, "Credit Market");

  // --- SAVE CONFIG & ABIS ---

  const config = {
    VeritasToken: tokenAddress,
    ServiceRegistry: registryAddress,
    TrustID: trustIDAddress,
    StakingManager: stakingAddress,
    ScienceLab: scienceAddress,
    Governance: governanceAddress,
    LegacyIdentityBridge: bridgeAddress,
    MediaNode: mediaAddress,
    ArbitrationCourt: arbitrationAddress,
    CreditMarket: creditAddress
  };
  
  // 1. Indexer Config
  if (!fs.existsSync("indexer")) fs.mkdirSync("indexer");
  fs.writeFileSync("indexer/config.json", JSON.stringify(config, null, 2));

  // 2. Frontend Config
  const frontendConfigPath = "frontend/src/config.js";
  const frontendConfigContent = `import { http, createConfig } from 'wagmi'
import { mainnet, localhost } from 'wagmi/chains'
import { injected } from 'wagmi/connectors'

export const CONTRACTS = ${JSON.stringify(config, null, 2)}

export const config = createConfig({
  chains: [localhost],
  connectors: [
    injected(),
  ],
  transports: {
    [localhost.id]: http(),
  },
})
`;
  fs.writeFileSync(frontendConfigPath, frontendConfigContent);

  // 3. Copy ABIs
  const abiDir = "frontend/src/abis";
  if (!fs.existsSync(abiDir)) fs.mkdirSync(abiDir, { recursive: true });

  const contracts = [
    "VeritasToken", "ServiceRegistry", "TrustID", 
    "StakingManager", "ScienceLab", "Governance", "LegacyIdentityBridge",
    "MediaNode", "ArbitrationCourt", "CreditMarket"
  ];

  for (const name of contracts) {
    const artifactPath = path.join(__dirname, `../artifacts/contracts/${name}.sol/${name}.json`);
    if (fs.existsSync(artifactPath)) {
      const artifact = JSON.parse(fs.readFileSync(artifactPath));
      fs.writeFileSync(path.join(abiDir, `${name}.json`), JSON.stringify(artifact, null, 2));
    }
  }

  console.log("Deployment complete and frontend config updated.");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
