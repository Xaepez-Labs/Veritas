import { http, createConfig } from 'wagmi'
import { mainnet, localhost } from 'wagmi/chains'
import { injected } from 'wagmi/connectors'

export const CONTRACTS = {
  "VeritasToken": "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512",
  "ServiceRegistry": "0xCf7Ed3AccA5a467e9e704C703E8D87F634fB0Fc9",
  "TrustID": "0x5FC8d32690cc91D4c39d9d3abcBD16989F875707",
  "StakingManager": "0x2279B7A0a67DB372996a5FaB50D91eAA73d2eBe6",
  "ScienceLab": "0x0B306BF915C4d645ff596e518fAf3F9669b97016",
  "Governance": "0x68B1D87F95878fE05B998F19b66F4baba5De1aed",
  "LegacyIdentityBridge": "0x59b670e9fA9D0A427751Af201D676719a970857b",
  "MediaNode": "0x4A679253410272dd5232B3Ff7cF5dbB88f295319",
  "ArbitrationCourt": "0xc5a5C42992dECbae36851359345FE25997F5C42d",
  "CreditMarket": "0xc3e53F4d16Ae77Db1c982e75a937B9f60FE63690"
}

export const config = createConfig({
  chains: [localhost],
  connectors: [
    injected(),
  ],
  transports: {
    [localhost.id]: http(),
  },
})
