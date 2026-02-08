# Veritas Core Protocol

The central infrastructure layer for the Veritas decentralized verification economy.

## Architecture

1.  **Smart Contracts (Hardhat)**
    *   `VeritasToken`: ERC20 Token with Slashing.
    *   `TrustID`: Soulbound Token (ERC721) for Reputation.
    *   `ServiceRegistry`: Whitelist and Governance for apps.

2.  **Indexer (Node.js)**
    *   Listens to events (`ServiceRegistered`, `ReputationUpdated`, `MalpracticeReported`).
    *   Stores data in `indexer/db.json`.

3.  **Frontend (React + Vite + Wagmi)**
    *   Dashboard to view services, check reputation, and report malpractice.

## Quick Start

### 1. Start Local Blockchain
```bash
npx hardhat node
```

### 2. Deploy & Simulate
In a new terminal:
```bash
# Deploys contracts and emits initial events
npx hardhat run scripts/simulate_events.js --network localhost
```

### 3. Start Indexer
```bash
cd indexer
npm start
```

### 4. Start Frontend
```bash
cd frontend
npm run dev
```

## Testing
Run the smart contract test suite:
```bash
npx hardhat test
```
