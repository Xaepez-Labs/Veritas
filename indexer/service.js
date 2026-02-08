const { ethers, JsonRpcProvider } = require("ethers");
const fs = require("fs");
const path = require("path");

const DB_FILE = path.join(__dirname, "db.json");
const CONFIG_FILE = path.join(__dirname, "config.json");

// ABI Snippets
const REGISTRY_ABI = [
  "event ServiceRegistered(address indexed service, string name)",
  "event MalpracticeReported(address indexed reporter, address indexed user, string reason)"
];
const TRUSTID_ABI = [
  "event ReputationUpdated(address indexed user, int256 newScore, int256 change)"
];
const STAKING_ABI = [
  "event Staked(address indexed user, uint256 amount)",
  "event Unstaked(address indexed user, uint256 amount)",
  "event StakeSlashed(address indexed user, uint256 amount, address indexed reporter)"
];
const SCIENCE_ABI = [
  "event PaperSubmitted(address indexed researcher, string ipfsHash)"
];
const GOVERNANCE_ABI = [
  "event ProposalCreated(uint256 indexed id, address indexed proposer, address target, string description)",
  "event Voted(uint256 indexed id, address indexed voter, bool support, uint256 weight)",
  "event ProposalExecuted(uint256 indexed id)"
];

async function main() {
  // Ensure DB exists
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify({ events: [] }, null, 2));
  }

  // Load Config (Wait for it if not exists, for simulation purposes we assume it's created by script)
  if (!fs.existsSync(CONFIG_FILE)) {
    console.error("Config file not found. Run simulation script first.");
    process.exit(1);
  }
  const config = JSON.parse(fs.readFileSync(CONFIG_FILE));

  // Connect to Local Node
  const provider = new JsonRpcProvider("http://127.0.0.1:8545");
  
  // Contracts
  const serviceRegistry = new ethers.Contract(config.ServiceRegistry, REGISTRY_ABI, provider);
  const trustID = new ethers.Contract(config.TrustID, TRUSTID_ABI, provider);
  const stakingManager = config.StakingManager ? new ethers.Contract(config.StakingManager, STAKING_ABI, provider) : null;
  const scienceLab = config.ScienceLab ? new ethers.Contract(config.ScienceLab, SCIENCE_ABI, provider) : null;
  const governance = config.Governance ? new ethers.Contract(config.Governance, GOVERNANCE_ABI, provider) : null;

  console.log("Indexer listening on", config.ServiceRegistry, "and", config.TrustID);
  if (stakingManager) console.log("Indexer listening on StakingManager:", config.StakingManager);
  if (scienceLab) console.log("Indexer listening on ScienceLab:", config.ScienceLab);
  if (governance) console.log("Indexer listening on Governance:", config.Governance);

  const saveEvent = (type, data) => {
    const db = JSON.parse(fs.readFileSync(DB_FILE));
    db.events.push({ type, timestamp: Date.now(), data });
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
    console.log(`[${type}] Saved to DB.`);
  };

  // Listeners
  serviceRegistry.on("ServiceRegistered", (service, name) => {
    saveEvent("ServiceRegistered", { service, name });
  });

  serviceRegistry.on("MalpracticeReported", (reporter, user, reason) => {
    saveEvent("MalpracticeReported", { reporter, user, reason });
  });

  trustID.on("ReputationUpdated", (user, newScore, change) => {
    saveEvent("ReputationUpdated", { user, newScore: newScore.toString(), change: change.toString() });
  });

  if (stakingManager) {
    stakingManager.on("Staked", (user, amount) => {
      saveEvent("Staked", { user, amount: amount.toString() });
    });
    stakingManager.on("Unstaked", (user, amount) => {
      saveEvent("Unstaked", { user, amount: amount.toString() });
    });
    stakingManager.on("StakeSlashed", (user, amount, reporter) => {
      saveEvent("StakeSlashed", { user, amount: amount.toString(), reporter });
    });
  }

  if (scienceLab) {
    scienceLab.on("PaperSubmitted", (researcher, ipfsHash) => {
      saveEvent("PaperSubmitted", { researcher, ipfsHash });
    });
  }

  if (governance) {
    governance.on("ProposalCreated", (id, proposer, target, description) => {
      saveEvent("ProposalCreated", { id: id.toString(), proposer, target, description });
    });
    governance.on("Voted", (id, voter, support, weight) => {
      saveEvent("Voted", { id: id.toString(), voter, support, weight: weight.toString() });
    });
    governance.on("ProposalExecuted", (id) => {
      saveEvent("ProposalExecuted", { id: id.toString() });
    });
  }

  // Keep alive
  process.stdin.resume();
}

main().catch(console.error);
