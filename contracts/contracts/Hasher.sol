// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title Hasher
 * @notice Hashing utility for the Privacy Mixer commitment scheme.
 * @dev Uses keccak256 for generating commitments and nullifier hashes.
 *      In a production system, this would use a ZK-friendly hash like Poseidon or MiMC.
 *      For this portfolio demonstration, keccak256 provides the same commitment pattern.
 */
library Hasher {
    /**
     * @notice Generates a commitment from a secret and nullifier.
     * @param _secret The secret value known only to the depositor.
     * @param _nullifier The nullifier value used to prevent double-spending.
     * @return The commitment hash: keccak256(abi.encodePacked(secret, nullifier))
     */
    function generateCommitment(
        bytes32 _secret,
        bytes32 _nullifier
    ) internal pure returns (bytes32) {
        return keccak256(abi.encodePacked(_secret, _nullifier));
    }

    /**
     * @notice Generates a nullifier hash from a nullifier.
     * @param _nullifier The nullifier value.
     * @return The nullifier hash: keccak256(abi.encodePacked(nullifier))
     */
    function generateNullifierHash(
        bytes32 _nullifier
    ) internal pure returns (bytes32) {
        return keccak256(abi.encodePacked(_nullifier));
    }

    /**
     * @notice Hashes two child nodes to produce a parent node in the Merkle tree.
     * @param _left The left child node.
     * @param _right The right child node.
     * @return The parent hash: keccak256(abi.encodePacked(left, right))
     */
    function hashLeftRight(
        bytes32 _left,
        bytes32 _right
    ) internal pure returns (bytes32) {
        return keccak256(abi.encodePacked(_left, _right));
    }
}
