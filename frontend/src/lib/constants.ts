// Privacy Mixer Contract ABI - extracted key functions from compiled artifacts
export const PRIVACY_MIXER_ABI = [
  // Constructor
  {
    inputs: [{ internalType: "uint256", name: "_denomination", type: "uint256" }],
    stateMutability: "nonpayable",
    type: "constructor",
  },
  // Events
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "bytes32", name: "commitment", type: "bytes32" },
      { indexed: false, internalType: "uint32", name: "leafIndex", type: "uint32" },
      { indexed: false, internalType: "uint256", name: "timestamp", type: "uint256" },
    ],
    name: "Deposit",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: false, internalType: "address", name: "to", type: "address" },
      { indexed: false, internalType: "bytes32", name: "nullifierHash", type: "bytes32" },
      { indexed: false, internalType: "uint256", name: "timestamp", type: "uint256" },
    ],
    name: "Withdrawal",
    type: "event",
  },
  // Functions
  {
    inputs: [{ internalType: "bytes32", name: "_commitment", type: "bytes32" }],
    name: "deposit",
    outputs: [],
    stateMutability: "payable",
    type: "function",
  },
  {
    inputs: [
      { internalType: "bytes32", name: "_secret", type: "bytes32" },
      { internalType: "bytes32", name: "_nullifier", type: "bytes32" },
      { internalType: "bytes32", name: "_root", type: "bytes32" },
      { internalType: "bytes32[20]", name: "_pathElements", type: "bytes32[20]" },
      { internalType: "uint32[20]", name: "_pathIndices", type: "uint32[20]" },
      { internalType: "address payable", name: "_recipient", type: "address" },
    ],
    name: "withdraw",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [],
    name: "denomination",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "getDepositCount",
    outputs: [{ internalType: "uint32", name: "", type: "uint32" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "bytes32", name: "", type: "bytes32" }],
    name: "commitments",
    outputs: [{ internalType: "bool", name: "", type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "bytes32", name: "_nullifierHash", type: "bytes32" }],
    name: "isSpent",
    outputs: [{ internalType: "bool", name: "", type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "bytes32", name: "_root", type: "bytes32" }],
    name: "isKnownRoot",
    outputs: [{ internalType: "bool", name: "", type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "root",
    outputs: [{ internalType: "bytes32", name: "", type: "bytes32" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "nextLeafIndex",
    outputs: [{ internalType: "uint32", name: "", type: "uint32" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    name: "zeros",
    outputs: [{ internalType: "bytes32", name: "", type: "bytes32" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "TREE_DEPTH",
    outputs: [{ internalType: "uint32", name: "", type: "uint32" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "ZERO_VALUE",
    outputs: [{ internalType: "bytes32", name: "", type: "bytes32" }],
    stateMutability: "view",
    type: "function",
  },
] as const;

// Contract addresses per network
// To configure for a testnet deployment:
// 1. Deploy the contract to your target network (e.g., npx hardhat run scripts/deploy.ts --network sepolia)
// 2. Copy the deployed contract address from the deployment output
// 3. Set it below for the corresponding chain ID
// You can also set the NEXT_PUBLIC_CONTRACT_ADDRESS environment variable to override at runtime
export const CONTRACT_ADDRESSES: Record<number, string> = {
  1: process.env.NEXT_PUBLIC_CONTRACT_ADDRESS_MAINNET || "", // Ethereum Mainnet
  5: process.env.NEXT_PUBLIC_CONTRACT_ADDRESS_GOERLI || "", // Goerli Testnet
  11155111: process.env.NEXT_PUBLIC_CONTRACT_ADDRESS_SEPOLIA || "", // Sepolia Testnet
  31337: process.env.NEXT_PUBLIC_CONTRACT_ADDRESS_LOCAL || "0x5FbDB2315678afecb367f032d93F642f64180aa3", // Hardhat local
  80001: process.env.NEXT_PUBLIC_CONTRACT_ADDRESS_MUMBAI || "", // Mumbai Testnet
};

// Default network chain ID (Hardhat local by default)
export const DEFAULT_CHAIN_ID = 31337;

// Denomination in ETH
export const DENOMINATION_ETH = "0.1";

// Tree depth for Merkle tree
export const TREE_DEPTH = 20;

// Supported networks
export const NETWORKS: Record<number, { name: string; rpcUrl: string }> = {
  1: { name: "Ethereum Mainnet", rpcUrl: "https://eth.llamarpc.com" },
  5: { name: "Goerli Testnet", rpcUrl: "https://rpc.ankr.com/eth_goerli" },
  11155111: { name: "Sepolia Testnet", rpcUrl: "https://rpc.sepolia.org" },
  31337: { name: "Hardhat Local", rpcUrl: "http://127.0.0.1:8545" },
  80001: { name: "Mumbai Testnet", rpcUrl: "https://rpc-mumbai.maticvigil.com" },
};
