# Privacy Mixer

A decentralized privacy mixer inspired by Tornado Cash, built as a portfolio demonstration of advanced blockchain development concepts including Merkle trees, cryptographic commitments, and on-chain verification.

## Overview

Privacy Mixer is a portfolio demonstration of the cryptographic concepts behind Tornado Cash, including Merkle trees, commitment-nullifier schemes, and on-chain verification. It implements the full deposit/withdraw flow with a fixed-denomination ETH pool.

**Important:** This simplified implementation does NOT provide real privacy. Because it uses on-chain verification of the raw commitment preimages (secret and nullifier) rather than zero-knowledge proofs, the deposit-withdrawal link is publicly visible on-chain. A production mixer like Tornado Cash uses ZK-SNARKs so that the withdrawer can prove they know a valid deposit without revealing *which* deposit it is. This project demonstrates the *concepts* and *architecture* of a mixer without achieving actual unlinkability.

## Architecture

```
+------------------+       +-------------------+       +------------------+
|                  |       |                   |       |                  |
|   Next.js        | <---> |   Ethers.js       | <---> |   Smart          |
|   Frontend       |       |   (Browser        |       |   Contracts      |
|   (React/TS)     |       |    Provider)      |       |   (Solidity)     |
|                  |       |                   |       |                  |
+------------------+       +-------------------+       +------------------+
        |                          |                          |
        v                          v                          v
  - Wallet UI              - Commitment Gen           - MerkleTree.sol
  - Deposit Flow           - Merkle Proof             - PrivacyMixer.sol
  - Withdraw Flow          - Note Encode/Decode       - Hasher.sol
  - Stats Display          - Event Queries
```

## How It Works

### Commitment Scheme

The privacy mixer uses a commitment-nullifier scheme:

1. **Deposit Phase:**
   - User generates two random 32-byte values: `secret` and `nullifier`
   - A commitment is computed: `commitment = keccak256(abi.encodePacked(secret, nullifier))`
   - The commitment is inserted into an on-chain Merkle tree
   - User receives a note encoding both the `secret` and `nullifier`

2. **Withdrawal Phase:**
   - User provides their secret note
   - The frontend reconstructs the commitment and computes `nullifierHash = keccak256(abi.encodePacked(nullifier))`
   - A Merkle proof is generated client-side by reconstructing the tree from Deposit events
   - The contract verifies: the commitment exists in the tree (via Merkle proof), and the nullifier has not been spent
   - ETH is sent to the specified recipient address

### Merkle Tree

- Tree depth: 20 (supports up to 1,048,576 deposits)
- Hash function: `keccak256(abi.encodePacked(left, right))`
- Zero value: `keccak256(abi.encodePacked("privacy_mixer_empty_leaf"))`
- Root history: fixed-size ring buffer of 100 recent roots
- The tree is stored on-chain and can be reconstructed from Deposit events

### Privacy Properties

> **Note:** The following describes the intended design pattern. In this simplified (non-ZK) implementation, the withdrawal transaction reveals the secret and nullifier on-chain, which allows anyone to link a withdrawal to its deposit. True unlinkability requires zero-knowledge proofs (ZK-SNARKs), which this project does not implement.

- The on-chain Merkle tree stores commitments without linking them to depositors
- The nullifier hash prevents double-spending without revealing the original nullifier
- In this design, the contract verifies `keccak256(secret, nullifier) == commitment` and `keccak256(nullifier) == nullifierHash` on-chain, which binds the nullifier to a specific commitment and prevents pool drain attacks
- A production ZK-based mixer would prove knowledge of a valid (secret, nullifier) pair without revealing which deposit it corresponds to

## Tech Stack

- **Smart Contracts:** Solidity 0.8.28, Hardhat, OpenZeppelin (ReentrancyGuard)
- **Frontend:** Next.js 15, React 19, TypeScript, Tailwind CSS
- **Blockchain Interaction:** Ethers.js v6
- **Testing:** Hardhat test framework with Chai

## Project Structure

```
privacymixer/
├── contracts/               # Smart contracts (Hardhat project)
│   ├── contracts/
│   │   ├── PrivacyMixer.sol   # Main mixer contract
│   │   ├── MerkleTree.sol     # Merkle tree implementation
│   │   └── Hasher.sol         # Hash utility library
│   ├── test/                  # Contract tests
│   ├── hardhat.config.ts
│   └── package.json
├── frontend/                # Next.js frontend
│   ├── src/
│   │   ├── app/               # App Router pages
│   │   ├── components/        # React components
│   │   ├── lib/               # Utilities and constants
│   │   └── types/             # TypeScript declarations
│   ├── next.config.ts
│   └── package.json
└── README.md
```

## Getting Started

### Prerequisites

- Node.js >= 18
- npm or yarn
- MetaMask browser extension

### Setup

1. **Clone the repository:**
   ```bash
   git clone https://github.com/yourusername/privacymixer.git
   cd privacymixer
   ```

2. **Install contract dependencies:**
   ```bash
   cd contracts
   npm install
   ```

3. **Compile contracts:**
   ```bash
   npx hardhat compile
   ```

4. **Run contract tests:**
   ```bash
   npx hardhat test
   ```

5. **Start a local blockchain:**
   ```bash
   npx hardhat node
   ```

6. **Deploy contracts (in a new terminal):**
   ```bash
   npx hardhat run scripts/deploy.ts --network localhost
   ```

7. **Install frontend dependencies:**
   ```bash
   cd ../frontend
   npm install
   ```

8. **Start the frontend:**
   ```bash
   npm run dev
   ```

9. **Open your browser:**
   Navigate to [http://localhost:3000](http://localhost:3000) and connect MetaMask to the local Hardhat network (Chain ID: 31337).

### MetaMask Configuration for Local Development

Add the Hardhat network to MetaMask:
- Network Name: Hardhat Local
- RPC URL: http://127.0.0.1:8545
- Chain ID: 31337
- Currency Symbol: ETH

Import a test account using one of Hardhat's default private keys.

## Deployment Guide

### Deploying Contracts to a Testnet

1. Create a `.env` file in the `contracts/` directory:
   ```
   PRIVATE_KEY=your_private_key_here
   SEPOLIA_RPC_URL=https://rpc.sepolia.org
   ETHERSCAN_API_KEY=your_etherscan_api_key
   ```

2. Deploy to Sepolia:
   ```bash
   npx hardhat run scripts/deploy.ts --network sepolia
   ```

3. Update `frontend/src/lib/constants.ts` with the deployed contract address.

### Deploying Frontend

The frontend can be deployed to Vercel, Netlify, or any static hosting:

```bash
cd frontend
npm run build
```

The build output in `.next/` is ready for deployment.

## Security Considerations

- **Not Audited:** These contracts have NOT been professionally audited
- **Simplified Proofs:** This implementation uses a simplified Merkle proof verification rather than zero-knowledge proofs (like the original Tornado Cash uses SNARKs)
- **Educational Purpose:** This project is intended as a portfolio piece and educational resource
- **No Mainnet Use:** Do NOT deploy to mainnet with real funds without a thorough audit
- **Front-running Risk:** Transactions are visible in the mempool before confirmation
- **Anonymity Set:** Privacy depends on the number of deposits in the pool - more deposits mean stronger privacy

## Key Differences from Tornado Cash

| Feature | Tornado Cash | This Project |
|---------|-------------|--------------|
| Proof System | zk-SNARKs (Groth16) | Merkle proofs + on-chain preimage verification |
| Privacy Level | Strong (zero-knowledge, unlinkable) | None (commitment revealed in withdrawal calldata) |
| Trusted Setup | Required | Not needed |
| Gas Cost | Higher (proof verification) | Lower |
| Complexity | Very high | Moderate |
| Pool Drain Protection | ZK proof binds nullifier to commitment | On-chain hash verification binds nullifier to commitment |

## License

This project is open source and available under the MIT License.

## Disclaimer

This software is provided "as is" without warranty of any kind. It is a demonstration project for educational and portfolio purposes only. The authors are not responsible for any loss of funds or other damages resulting from the use of this software. Always conduct your own research and security assessment before interacting with any smart contract or DeFi protocol.
