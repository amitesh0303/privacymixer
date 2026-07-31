// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./Hasher.sol";

/**
 * @title MerkleTree
 * @notice A fixed-depth Merkle tree for storing hashed commitments.
 * @dev Supports inserting leaves, computing roots, and verifying Merkle proofs.
 *      Uses a tree of depth 20, supporting up to 2^20 (1,048,576) deposits.
 *      Zero-value leaves are used for empty positions.
 */
contract MerkleTree {
    using Hasher for bytes32;

    /// @notice The depth of the Merkle tree
    uint32 public constant TREE_DEPTH = 20;

    /// @notice Maximum number of leaves the tree can hold (2^20)
    uint32 public constant MAX_LEAVES = 1048576;

    /// @notice The zero value used for empty leaves
    bytes32 public constant ZERO_VALUE =
        keccak256(abi.encodePacked("privacy_mixer_empty_leaf"));

    /// @notice The current number of leaves inserted
    uint32 public nextLeafIndex;

    /// @notice The current root of the Merkle tree
    bytes32 public root;

    /// @notice Stores the filled subtrees for efficient insertion
    bytes32[TREE_DEPTH] public filledSubtrees;

    /// @notice Pre-computed zero hashes for each level of the tree
    bytes32[TREE_DEPTH] public zeros;

    /// @notice Size of the root history ring buffer
    uint32 public constant ROOT_HISTORY_SIZE = 100;

    /// @notice Ring buffer of historical roots
    bytes32[100] public rootHistory;

    /// @notice Current index in the root history ring buffer
    uint32 public currentRootIndex;

    /// @notice Mapping of leaf index to leaf value
    mapping(uint32 => bytes32) public leaves;

    /// @notice Emitted when a new leaf is inserted into the tree
    event LeafInserted(bytes32 indexed leaf, uint32 leafIndex, bytes32 newRoot);

    constructor() {
        // Pre-compute zero hashes for each level
        bytes32 currentZero = ZERO_VALUE;
        for (uint32 i = 0; i < TREE_DEPTH; i++) {
            zeros[i] = currentZero;
            filledSubtrees[i] = currentZero;
            currentZero = Hasher.hashLeftRight(currentZero, currentZero);
        }

        // Initialize root as the hash of an empty tree
        root = currentZero;
        rootHistory[0] = root;
    }

    /**
     * @notice Inserts a new leaf into the Merkle tree.
     * @param _leaf The leaf value (commitment hash) to insert.
     * @return index The index at which the leaf was inserted.
     */
    function _insert(bytes32 _leaf) internal returns (uint32 index) {
        require(nextLeafIndex < MAX_LEAVES, "MerkleTree: tree is full");

        uint32 currentIndex = nextLeafIndex;
        bytes32 currentLevelHash = _leaf;
        bytes32 left;
        bytes32 right;

        for (uint32 i = 0; i < TREE_DEPTH; i++) {
            if (currentIndex % 2 == 0) {
                left = currentLevelHash;
                right = zeros[i];
                filledSubtrees[i] = currentLevelHash;
            } else {
                left = filledSubtrees[i];
                right = currentLevelHash;
            }

            currentLevelHash = Hasher.hashLeftRight(left, right);
            currentIndex /= 2;
        }

        leaves[nextLeafIndex] = _leaf;
        index = nextLeafIndex;
        nextLeafIndex++;

        root = currentLevelHash;
        uint32 newRootIndex = (currentRootIndex + 1) % ROOT_HISTORY_SIZE;
        currentRootIndex = newRootIndex;
        rootHistory[newRootIndex] = root;

        emit LeafInserted(_leaf, index, root);
    }

    /**
     * @notice Checks if a given root is known (exists in recent root history).
     * @param _root The root to check.
     * @return True if the root is in the recent history, false otherwise.
     */
    function isKnownRoot(bytes32 _root) public view returns (bool) {
        if (_root == bytes32(0)) return false;
        for (uint32 i = 0; i < ROOT_HISTORY_SIZE; i++) {
            if (rootHistory[i] == _root) {
                return true;
            }
        }
        return false;
    }

    /**
     * @notice Verifies a Merkle proof for a given leaf.
     * @param _leaf The leaf value to verify.
     * @param _pathElements The sibling hashes along the path from leaf to root.
     * @param _pathIndices The direction (0 = left, 1 = right) for each level.
     * @param _root The expected root.
     * @return True if the proof is valid, false otherwise.
     */
    function verifyMerkleProof(
        bytes32 _leaf,
        bytes32[TREE_DEPTH] calldata _pathElements,
        uint32[TREE_DEPTH] calldata _pathIndices,
        bytes32 _root
    ) public pure returns (bool) {
        bytes32 computedHash = _leaf;

        for (uint32 i = 0; i < TREE_DEPTH; i++) {
            if (_pathIndices[i] == 0) {
                computedHash = Hasher.hashLeftRight(
                    computedHash,
                    _pathElements[i]
                );
            } else {
                computedHash = Hasher.hashLeftRight(
                    _pathElements[i],
                    computedHash
                );
            }
        }

        return computedHash == _root;
    }
}
