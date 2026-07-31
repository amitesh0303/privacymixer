// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./MerkleTree.sol";
import "./Hasher.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title PrivacyMixer
 * @notice A privacy-preserving ETH mixer inspired by Tornado Cash.
 * @dev Allows users to deposit a fixed amount of ETH with a commitment hash,
 *      then withdraw to any address by providing a valid nullifier and Merkle proof.
 *      Uses a simplified commitment scheme: commitment = hash(secret, nullifier).
 *      In production, this would use ZK-SNARKs for full privacy.
 */
contract PrivacyMixer is MerkleTree, ReentrancyGuard {
    using Hasher for bytes32;

    /// @notice The fixed denomination for deposits and withdrawals (0.1 ETH)
    uint256 public immutable denomination;

    /// @notice Mapping of nullifier hashes to spent status (prevents double-spending)
    mapping(bytes32 => bool) public nullifierHashes;

    /// @notice Mapping of commitments to deposited status
    mapping(bytes32 => bool) public commitments;

    /// @notice Emitted when a deposit is made
    event Deposit(
        bytes32 indexed commitment,
        uint32 leafIndex,
        uint256 timestamp
    );

    /// @notice Emitted when a withdrawal is made
    event Withdrawal(
        address to,
        bytes32 nullifierHash,
        uint256 timestamp
    );

    /**
     * @notice Constructs the PrivacyMixer contract.
     * @param _denomination The fixed amount of ETH for each deposit/withdrawal (in wei).
     */
    constructor(uint256 _denomination) MerkleTree() {
        require(_denomination > 0, "PrivacyMixer: denomination must be > 0");
        denomination = _denomination;
    }

    /**
     * @notice Deposits ETH into the mixer with a commitment.
     * @dev The commitment should be generated off-chain as hash(secret, nullifier).
     *      The user must send exactly the denomination amount.
     * @param _commitment The commitment hash (hash of secret and nullifier).
     */
    function deposit(bytes32 _commitment) external payable nonReentrant {
        require(
            msg.value == denomination,
            "PrivacyMixer: incorrect deposit amount"
        );
        require(
            !commitments[_commitment],
            "PrivacyMixer: commitment already exists"
        );
        require(
            _commitment != bytes32(0),
            "PrivacyMixer: invalid commitment"
        );

        // Mark commitment as used
        commitments[_commitment] = true;

        // Insert commitment into Merkle tree
        uint32 leafIndex = _insert(_commitment);

        emit Deposit(_commitment, leafIndex, block.timestamp);
    }

    /**
     * @notice Withdraws ETH from the mixer by proving knowledge of a valid deposit.
     * @dev The caller must provide:
     *      - The raw secret and nullifier (to verify commitment and nullifier hash on-chain)
     *      - A valid Merkle proof showing the commitment exists in the tree
     *      - The recipient address
     *      NOTE: This simplified design reveals the commitment on-chain during withdrawal,
     *      so deposit-withdrawal linkage is publicly visible. A production mixer would
     *      use ZK-SNARKs to hide which commitment is being withdrawn.
     * @param _secret The original secret used to create the commitment.
     * @param _nullifier The original nullifier used to create the commitment.
     * @param _root The Merkle root to verify against.
     * @param _pathElements The sibling hashes for the Merkle proof.
     * @param _pathIndices The path directions (0=left, 1=right) for the proof.
     * @param _recipient The address to receive the withdrawn ETH.
     */
    function withdraw(
        bytes32 _secret,
        bytes32 _nullifier,
        bytes32 _root,
        bytes32[TREE_DEPTH] calldata _pathElements,
        uint32[TREE_DEPTH] calldata _pathIndices,
        address payable _recipient
    ) external nonReentrant {
        // Derive commitment and nullifier hash from raw preimages
        bytes32 _commitment = Hasher.generateCommitment(_secret, _nullifier);
        bytes32 _nullifierHash = Hasher.generateNullifierHash(_nullifier);

        require(
            !nullifierHashes[_nullifierHash],
            "PrivacyMixer: nullifier already spent"
        );
        require(
            isKnownRoot(_root),
            "PrivacyMixer: unknown root"
        );
        require(
            _recipient != address(0),
            "PrivacyMixer: invalid recipient"
        );
        require(
            commitments[_commitment],
            "PrivacyMixer: unknown commitment"
        );

        // Verify the Merkle proof
        require(
            verifyMerkleProof(_commitment, _pathElements, _pathIndices, _root),
            "PrivacyMixer: invalid Merkle proof"
        );

        // Mark nullifier as spent
        nullifierHashes[_nullifierHash] = true;

        // Transfer ETH to recipient
        (bool success, ) = _recipient.call{value: denomination}("");
        require(success, "PrivacyMixer: ETH transfer failed");

        emit Withdrawal(_recipient, _nullifierHash, block.timestamp);
    }

    /**
     * @notice Checks if a nullifier has been spent.
     * @param _nullifierHash The nullifier hash to check.
     * @return True if the nullifier has been spent, false otherwise.
     */
    function isSpent(bytes32 _nullifierHash) public view returns (bool) {
        return nullifierHashes[_nullifierHash];
    }

    /**
     * @notice Returns the current number of deposits.
     * @return The number of leaves (deposits) in the tree.
     */
    function getDepositCount() public view returns (uint32) {
        return nextLeafIndex;
    }
}
