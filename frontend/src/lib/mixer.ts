import { ethers } from "ethers";
import { TREE_DEPTH, PRIVACY_MIXER_ABI } from "./constants";

/**
 * Generate a cryptographically secure random bytes32 value.
 */
export function randomBytes32(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return ethers.hexlify(bytes);
}

/**
 * Generate a random secret for the deposit note.
 */
export function generateSecret(): string {
  return randomBytes32();
}

/**
 * Generate a random nullifier for the deposit note.
 */
export function generateNullifier(): string {
  return randomBytes32();
}

/**
 * Compute the commitment from secret and nullifier.
 * commitment = keccak256(abi.encodePacked(secret, nullifier))
 */
export function computeCommitment(secret: string, nullifier: string): string {
  return ethers.solidityPackedKeccak256(
    ["bytes32", "bytes32"],
    [secret, nullifier]
  );
}

/**
 * Compute the nullifier hash from the nullifier.
 * nullifierHash = keccak256(abi.encodePacked(nullifier))
 */
export function computeNullifierHash(nullifier: string): string {
  return ethers.solidityPackedKeccak256(["bytes32"], [nullifier]);
}

/**
 * Hash two child nodes together to form a parent in the Merkle tree.
 * hashLeftRight = keccak256(abi.encodePacked(left, right))
 */
export function hashLeftRight(left: string, right: string): string {
  return ethers.solidityPackedKeccak256(
    ["bytes32", "bytes32"],
    [left, right]
  );
}

/**
 * Compute the zero values for each level of the Merkle tree.
 * zeros[0] = keccak256(abi.encodePacked("privacy_mixer_empty_leaf"))
 * zeros[i] = hashLeftRight(zeros[i-1], zeros[i-1])
 * This must match the contract's ZERO_VALUE constant.
 */
export function computeZeros(): string[] {
  const zeros: string[] = new Array(TREE_DEPTH);
  zeros[0] = ethers.keccak256(ethers.toUtf8Bytes("privacy_mixer_empty_leaf"));
  for (let i = 1; i < TREE_DEPTH; i++) {
    zeros[i] = hashLeftRight(zeros[i - 1], zeros[i - 1]);
  }
  return zeros;
}

/**
 * Encode a deposit note as a base64 string containing the secret and nullifier.
 */
export function encodeNote(secret: string, nullifier: string): string {
  const data = JSON.stringify({ secret, nullifier });
  return btoa(data);
}

/**
 * Decode a deposit note from base64 string back to secret and nullifier.
 */
export function decodeNote(note: string): { secret: string; nullifier: string } {
  try {
    const data = JSON.parse(atob(note));
    if (!data.secret || !data.nullifier) {
      throw new Error("Invalid note format");
    }
    return { secret: data.secret, nullifier: data.nullifier };
  } catch {
    throw new Error("Failed to decode note. Please check the note format.");
  }
}

/**
 * Represents a deposit event from the contract.
 */
export interface DepositEvent {
  commitment: string;
  leafIndex: number;
  timestamp: number;
}

/**
 * Fetch all deposit events from the contract.
 */
export async function getDepositEvents(
  contract: ethers.Contract
): Promise<DepositEvent[]> {
  const filter = contract.filters.Deposit();
  const events = await contract.queryFilter(filter, 0, "latest");

  return events.map((event) => {
    const log = event as ethers.EventLog;
    return {
      commitment: log.args[0] as string,
      leafIndex: Number(log.args[1]),
      timestamp: Number(log.args[2]),
    };
  });
}

/**
 * Rebuild the Merkle tree from deposit events and generate a proof for a given commitment.
 */
export function generateMerkleProof(
  deposits: DepositEvent[],
  targetCommitment: string
): {
  root: string;
  pathElements: string[];
  pathIndices: number[];
  leafIndex: number;
} {
  const zeros = computeZeros();

  // Find the target leaf index
  const targetDeposit = deposits.find(
    (d) => d.commitment.toLowerCase() === targetCommitment.toLowerCase()
  );
  if (!targetDeposit) {
    throw new Error("Commitment not found in deposit events");
  }
  const leafIndex = targetDeposit.leafIndex;

  // Build the tree layer by layer
  const totalLeaves = 2 ** TREE_DEPTH;
  let currentLayer: string[] = new Array(totalLeaves).fill(zeros[0]);

  // Fill in known leaves
  for (const deposit of deposits) {
    currentLayer[deposit.leafIndex] = deposit.commitment;
  }

  const pathElements: string[] = [];
  const pathIndices: number[] = [];
  let currentIndex = leafIndex;

  // Build tree from bottom up, collecting proof elements
  for (let level = 0; level < TREE_DEPTH; level++) {
    const siblingIndex = currentIndex % 2 === 0 ? currentIndex + 1 : currentIndex - 1;
    pathElements.push(currentLayer[siblingIndex]);
    pathIndices.push(currentIndex % 2);

    // Compute next layer
    const nextLayerSize = currentLayer.length / 2;
    const nextLayer: string[] = new Array(nextLayerSize);
    for (let i = 0; i < nextLayerSize; i++) {
      nextLayer[i] = hashLeftRight(currentLayer[2 * i], currentLayer[2 * i + 1]);
    }
    currentLayer = nextLayer;
    currentIndex = Math.floor(currentIndex / 2);
  }

  const root = currentLayer[0];

  return { root, pathElements, pathIndices, leafIndex };
}

/**
 * Generate a Merkle proof using an optimized approach.
 * Instead of storing the full tree, we compute only the path we need.
 */
export function generateMerkleProofOptimized(
  deposits: DepositEvent[],
  targetCommitment: string
): {
  root: string;
  pathElements: string[];
  pathIndices: number[];
  leafIndex: number;
} {
  const zeros = computeZeros();
  const numLeaves = deposits.length;

  // Find the target leaf index
  const targetDeposit = deposits.find(
    (d) => d.commitment.toLowerCase() === targetCommitment.toLowerCase()
  );
  if (!targetDeposit) {
    throw new Error("Commitment not found in deposit events");
  }
  const leafIndex = targetDeposit.leafIndex;

  // Build layers using only populated portion of the tree
  const maxIndex = Math.max(...deposits.map((d) => d.leafIndex));
  const layerSize = Math.max(2, 2 ** Math.ceil(Math.log2(maxIndex + 2)));

  let currentLayer: Map<number, string> = new Map();

  // Initialize leaves
  for (const deposit of deposits) {
    currentLayer.set(deposit.leafIndex, deposit.commitment);
  }

  const pathElements: string[] = [];
  const pathIndices: number[] = [];
  let currentIndex = leafIndex;

  for (let level = 0; level < TREE_DEPTH; level++) {
    const siblingIndex = currentIndex % 2 === 0 ? currentIndex + 1 : currentIndex - 1;
    const sibling = currentLayer.get(siblingIndex) ?? zeros[level];
    pathElements.push(sibling);
    pathIndices.push(currentIndex % 2);

    // Compute next layer
    const nextLayer: Map<number, string> = new Map();
    const allIndices = new Set<number>();
    for (const idx of currentLayer.keys()) {
      allIndices.add(Math.floor(idx / 2));
    }
    // Also need the parent of our current index
    allIndices.add(Math.floor(currentIndex / 2));

    for (const parentIdx of allIndices) {
      const left = currentLayer.get(parentIdx * 2) ?? zeros[level];
      const right = currentLayer.get(parentIdx * 2 + 1) ?? zeros[level];
      nextLayer.set(parentIdx, hashLeftRight(left, right));
    }

    currentLayer = nextLayer;
    currentIndex = Math.floor(currentIndex / 2);
  }

  const root = currentLayer.get(0) ?? zeros[TREE_DEPTH - 1];

  return { root, pathElements, pathIndices, leafIndex };
}

/**
 * Get the mixer contract instance.
 */
export function getMixerContract(
  address: string,
  signerOrProvider: ethers.Signer | ethers.Provider
): ethers.Contract {
  return new ethers.Contract(address, PRIVACY_MIXER_ABI, signerOrProvider);
}

/**
 * Pad arrays to TREE_DEPTH length for contract call.
 */
export function padProofArrays(
  pathElements: string[],
  pathIndices: number[]
): { paddedElements: string[]; paddedIndices: number[] } {
  const paddedElements = [...pathElements];
  const paddedIndices = [...pathIndices];
  const zeros = computeZeros();

  while (paddedElements.length < TREE_DEPTH) {
    paddedElements.push(zeros[paddedElements.length]);
    paddedIndices.push(0);
  }

  return { paddedElements, paddedIndices };
}
