import { expect } from "chai";
import { ethers } from "hardhat";
import { PrivacyMixer } from "../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

describe("PrivacyMixer", function () {
  let mixer: PrivacyMixer;
  let owner: SignerWithAddress;
  let depositor: SignerWithAddress;
  let recipient: SignerWithAddress;
  let other: SignerWithAddress;

  const DENOMINATION = ethers.parseEther("0.1");
  const TREE_DEPTH = 20;

  /**
   * Helper: Generate a random secret and nullifier.
   */
  function generateNote() {
    const secret = ethers.randomBytes(32);
    const nullifier = ethers.randomBytes(32);
    const commitment = ethers.keccak256(
      ethers.solidityPacked(["bytes32", "bytes32"], [secret, nullifier])
    );
    const nullifierHash = ethers.keccak256(
      ethers.solidityPacked(["bytes32"], [nullifier])
    );
    return {
      secret: ethers.hexlify(secret),
      nullifier: ethers.hexlify(nullifier),
      commitment,
      nullifierHash,
    };
  }

  /**
   * Helper: Compute the Merkle proof for a leaf at a given index.
   * Uses an optimized sparse tree approach - only computes necessary nodes.
   */
  async function computeMerkleProof(
    leafIndex: number,
    allCommitments: string[]
  ) {
    const ZERO_VALUE = ethers.keccak256(
      ethers.toUtf8Bytes("privacy_mixer_empty_leaf")
    );

    // Pre-compute zero hashes for each level
    const zeroHashes: string[] = [ZERO_VALUE];
    for (let i = 1; i < TREE_DEPTH; i++) {
      zeroHashes.push(
        ethers.keccak256(
          ethers.solidityPacked(
            ["bytes32", "bytes32"],
            [zeroHashes[i - 1], zeroHashes[i - 1]]
          )
        )
      );
    }

    // Build a sparse tree using only the necessary nodes
    // Each level is a map from index to hash
    const layers: Map<number, string>[] = [];

    // First layer: populated commitments
    const layer0 = new Map<number, string>();
    for (let i = 0; i < allCommitments.length; i++) {
      layer0.set(i, allCommitments[i]);
    }
    layers.push(layer0);

    // Build layers up, only computing nodes that differ from zeros
    for (let level = 0; level < TREE_DEPTH; level++) {
      const currentLayer = layers[level];
      const nextLayer = new Map<number, string>();

      // Get all parent indices that need computing
      const parentIndices = new Set<number>();
      for (const idx of currentLayer.keys()) {
        parentIndices.add(Math.floor(idx / 2));
      }

      for (const parentIdx of parentIndices) {
        const leftIdx = parentIdx * 2;
        const rightIdx = parentIdx * 2 + 1;
        const left = currentLayer.get(leftIdx) || zeroHashes[level];
        const right = currentLayer.get(rightIdx) || zeroHashes[level];
        const hash = ethers.keccak256(
          ethers.solidityPacked(["bytes32", "bytes32"], [left, right])
        );
        nextLayer.set(parentIdx, hash);
      }

      layers.push(nextLayer);
    }

    // Extract proof elements and indices
    const pathElements: string[] = [];
    const pathIndices: number[] = [];

    let currentIndex = leafIndex;
    for (let level = 0; level < TREE_DEPTH; level++) {
      const siblingIndex =
        currentIndex % 2 === 0 ? currentIndex + 1 : currentIndex - 1;
      const sibling = layers[level].get(siblingIndex) || zeroHashes[level];
      pathElements.push(sibling);
      pathIndices.push(currentIndex % 2 === 0 ? 0 : 1);
      currentIndex = Math.floor(currentIndex / 2);
    }

    const root = layers[TREE_DEPTH].get(0) || zeroHashes[TREE_DEPTH - 1];

    return { pathElements, pathIndices, root };
  }

  beforeEach(async function () {
    [owner, depositor, recipient, other] = await ethers.getSigners();

    const PrivacyMixerFactory = await ethers.getContractFactory("PrivacyMixer");
    mixer = await PrivacyMixerFactory.deploy(DENOMINATION);
    await mixer.waitForDeployment();
  });

  describe("Deployment", function () {
    it("should set the correct denomination", async function () {
      expect(await mixer.denomination()).to.equal(DENOMINATION);
    });

    it("should initialize with zero deposits", async function () {
      expect(await mixer.getDepositCount()).to.equal(0);
    });

    it("should have a valid initial root", async function () {
      const root = await mixer.root();
      expect(root).to.not.equal(ethers.ZeroHash);
    });

    it("should revert deployment with zero denomination", async function () {
      const PrivacyMixerFactory = await ethers.getContractFactory("PrivacyMixer");
      await expect(
        PrivacyMixerFactory.deploy(0)
      ).to.be.revertedWith("PrivacyMixer: denomination must be > 0");
    });
  });

  describe("Deposit", function () {
    it("should accept a valid deposit", async function () {
      const note = generateNote();

      await expect(
        mixer.connect(depositor).deposit(note.commitment, { value: DENOMINATION })
      ).to.not.be.reverted;

      expect(await mixer.getDepositCount()).to.equal(1);
      expect(await mixer.commitments(note.commitment)).to.be.true;
    });

    it("should emit a Deposit event", async function () {
      const note = generateNote();

      await expect(
        mixer.connect(depositor).deposit(note.commitment, { value: DENOMINATION })
      )
        .to.emit(mixer, "Deposit")
        .withArgs(note.commitment, 0, (value: any) => true);
    });

    it("should reject deposit with incorrect amount (too low)", async function () {
      const note = generateNote();

      await expect(
        mixer.connect(depositor).deposit(note.commitment, {
          value: ethers.parseEther("0.05"),
        })
      ).to.be.revertedWith("PrivacyMixer: incorrect deposit amount");
    });

    it("should reject deposit with incorrect amount (too high)", async function () {
      const note = generateNote();

      await expect(
        mixer.connect(depositor).deposit(note.commitment, {
          value: ethers.parseEther("0.2"),
        })
      ).to.be.revertedWith("PrivacyMixer: incorrect deposit amount");
    });

    it("should reject deposit with zero value", async function () {
      const note = generateNote();

      await expect(
        mixer.connect(depositor).deposit(note.commitment, { value: 0 })
      ).to.be.revertedWith("PrivacyMixer: incorrect deposit amount");
    });

    it("should reject duplicate commitment", async function () {
      const note = generateNote();

      await mixer.connect(depositor).deposit(note.commitment, { value: DENOMINATION });

      await expect(
        mixer.connect(depositor).deposit(note.commitment, { value: DENOMINATION })
      ).to.be.revertedWith("PrivacyMixer: commitment already exists");
    });

    it("should reject zero commitment", async function () {
      await expect(
        mixer.connect(depositor).deposit(ethers.ZeroHash, { value: DENOMINATION })
      ).to.be.revertedWith("PrivacyMixer: invalid commitment");
    });

    it("should update the Merkle root after deposit", async function () {
      const rootBefore = await mixer.root();
      const note = generateNote();

      await mixer.connect(depositor).deposit(note.commitment, { value: DENOMINATION });

      const rootAfter = await mixer.root();
      expect(rootAfter).to.not.equal(rootBefore);
    });

    it("should handle multiple deposits", async function () {
      const notes = [generateNote(), generateNote(), generateNote()];

      for (let i = 0; i < notes.length; i++) {
        await mixer.connect(depositor).deposit(notes[i].commitment, { value: DENOMINATION });
      }

      expect(await mixer.getDepositCount()).to.equal(3);
    });

    it("should increase contract balance on deposit", async function () {
      const note = generateNote();
      const balanceBefore = await ethers.provider.getBalance(
        await mixer.getAddress()
      );

      await mixer.connect(depositor).deposit(note.commitment, { value: DENOMINATION });

      const balanceAfter = await ethers.provider.getBalance(
        await mixer.getAddress()
      );
      expect(balanceAfter - balanceBefore).to.equal(DENOMINATION);
    });
  });

  describe("Withdrawal", function () {
    it("should allow a valid withdrawal", async function () {
      const note = generateNote();

      // Deposit
      await mixer.connect(depositor).deposit(note.commitment, { value: DENOMINATION });

      // Compute Merkle proof
      const { pathElements, pathIndices, root } = await computeMerkleProof(0, [
        note.commitment,
      ]);

      // Verify root matches contract
      const contractRoot = await mixer.root();
      expect(root).to.equal(contractRoot);

      // Withdraw using raw secret and nullifier
      const recipientBalanceBefore = await ethers.provider.getBalance(
        recipient.address
      );

      await mixer
        .connect(other)
        .withdraw(
          note.secret,
          note.nullifier,
          root,
          pathElements as any,
          pathIndices as any,
          recipient.address
        );

      const recipientBalanceAfter = await ethers.provider.getBalance(
        recipient.address
      );
      expect(recipientBalanceAfter - recipientBalanceBefore).to.equal(
        DENOMINATION
      );
    });

    it("should emit a Withdrawal event", async function () {
      const note = generateNote();

      await mixer.connect(depositor).deposit(note.commitment, { value: DENOMINATION });

      const { pathElements, pathIndices, root } = await computeMerkleProof(0, [
        note.commitment,
      ]);

      await expect(
        mixer
          .connect(other)
          .withdraw(
            note.secret,
            note.nullifier,
            root,
            pathElements as any,
            pathIndices as any,
            recipient.address
          )
      )
        .to.emit(mixer, "Withdrawal")
        .withArgs(recipient.address, note.nullifierHash, (value: any) => true);
    });

    it("should mark nullifier as spent after withdrawal", async function () {
      const note = generateNote();

      await mixer.connect(depositor).deposit(note.commitment, { value: DENOMINATION });

      const { pathElements, pathIndices, root } = await computeMerkleProof(0, [
        note.commitment,
      ]);

      expect(await mixer.isSpent(note.nullifierHash)).to.be.false;

      await mixer
        .connect(other)
        .withdraw(
          note.secret,
          note.nullifier,
          root,
          pathElements as any,
          pathIndices as any,
          recipient.address
        );

      expect(await mixer.isSpent(note.nullifierHash)).to.be.true;
    });

    it("should allow withdrawal from any account (relayer pattern)", async function () {
      const note = generateNote();

      await mixer.connect(depositor).deposit(note.commitment, { value: DENOMINATION });

      const { pathElements, pathIndices, root } = await computeMerkleProof(0, [
        note.commitment,
      ]);

      // A different account (acting as relayer) performs the withdrawal
      await expect(
        mixer
          .connect(other)
          .withdraw(
            note.secret,
            note.nullifier,
            root,
            pathElements as any,
            pathIndices as any,
            recipient.address
          )
      ).to.not.be.reverted;
    });
  });

  describe("Double-Spend Prevention", function () {
    it("should reject withdrawal with already-spent nullifier", async function () {
      const note = generateNote();

      await mixer.connect(depositor).deposit(note.commitment, { value: DENOMINATION });

      const { pathElements, pathIndices, root } = await computeMerkleProof(0, [
        note.commitment,
      ]);

      // First withdrawal succeeds
      await mixer
        .connect(other)
        .withdraw(
          note.secret,
          note.nullifier,
          root,
          pathElements as any,
          pathIndices as any,
          recipient.address
        );

      // Second withdrawal with same nullifier should fail
      await expect(
        mixer
          .connect(other)
          .withdraw(
            note.secret,
            note.nullifier,
            root,
            pathElements as any,
            pathIndices as any,
            recipient.address
          )
      ).to.be.revertedWith("PrivacyMixer: nullifier already spent");
    });

    it("should reject withdrawal with a different nullifier for the same commitment (pool drain prevention)", async function () {
      const note = generateNote();

      await mixer.connect(depositor).deposit(note.commitment, { value: DENOMINATION });

      const { pathElements, pathIndices, root } = await computeMerkleProof(0, [
        note.commitment,
      ]);

      // First withdrawal succeeds
      await mixer
        .connect(other)
        .withdraw(
          note.secret,
          note.nullifier,
          root,
          pathElements as any,
          pathIndices as any,
          recipient.address
        );

      // Attempt to withdraw using a fake nullifier but real secret
      // This would compute a different commitment, so it should fail
      const fakeNullifier = ethers.hexlify(ethers.randomBytes(32));
      await expect(
        mixer
          .connect(other)
          .withdraw(
            note.secret,
            fakeNullifier,
            root,
            pathElements as any,
            pathIndices as any,
            recipient.address
          )
      ).to.be.revertedWith("PrivacyMixer: unknown commitment");
    });

    it("should reject withdrawal with wrong secret (even if nullifier is correct)", async function () {
      const note = generateNote();

      await mixer.connect(depositor).deposit(note.commitment, { value: DENOMINATION });

      const { pathElements, pathIndices, root } = await computeMerkleProof(0, [
        note.commitment,
      ]);

      // Attempt to withdraw using wrong secret but correct nullifier
      const fakeSecret = ethers.hexlify(ethers.randomBytes(32));
      await expect(
        mixer
          .connect(other)
          .withdraw(
            fakeSecret,
            note.nullifier,
            root,
            pathElements as any,
            pathIndices as any,
            recipient.address
          )
      ).to.be.revertedWith("PrivacyMixer: unknown commitment");
    });
  });

  describe("Invalid Proof Rejection", function () {
    it("should reject withdrawal with invalid Merkle proof", async function () {
      const note = generateNote();

      await mixer.connect(depositor).deposit(note.commitment, { value: DENOMINATION });

      const { pathElements, pathIndices, root } = await computeMerkleProof(0, [
        note.commitment,
      ]);

      // Tamper with path elements
      const invalidPathElements = [...pathElements];
      invalidPathElements[0] = ethers.keccak256(ethers.toUtf8Bytes("invalid"));

      await expect(
        mixer
          .connect(other)
          .withdraw(
            note.secret,
            note.nullifier,
            root,
            invalidPathElements as any,
            pathIndices as any,
            recipient.address
          )
      ).to.be.revertedWith("PrivacyMixer: invalid Merkle proof");
    });

    it("should reject withdrawal with unknown root", async function () {
      const note = generateNote();

      await mixer.connect(depositor).deposit(note.commitment, { value: DENOMINATION });

      const { pathElements, pathIndices } = await computeMerkleProof(0, [
        note.commitment,
      ]);

      const fakeRoot = ethers.keccak256(ethers.toUtf8Bytes("fake_root"));

      await expect(
        mixer
          .connect(other)
          .withdraw(
            note.secret,
            note.nullifier,
            fakeRoot,
            pathElements as any,
            pathIndices as any,
            recipient.address
          )
      ).to.be.revertedWith("PrivacyMixer: unknown root");
    });

    it("should reject withdrawal with unknown commitment (wrong preimages)", async function () {
      const note = generateNote();
      const fakeNote = generateNote();

      await mixer.connect(depositor).deposit(note.commitment, { value: DENOMINATION });

      const { pathElements, pathIndices, root } = await computeMerkleProof(0, [
        note.commitment,
      ]);

      await expect(
        mixer
          .connect(other)
          .withdraw(
            fakeNote.secret,
            fakeNote.nullifier,
            root,
            pathElements as any,
            pathIndices as any,
            recipient.address
          )
      ).to.be.revertedWith("PrivacyMixer: unknown commitment");
    });

    it("should reject withdrawal to zero address", async function () {
      const note = generateNote();

      await mixer.connect(depositor).deposit(note.commitment, { value: DENOMINATION });

      const { pathElements, pathIndices, root } = await computeMerkleProof(0, [
        note.commitment,
      ]);

      await expect(
        mixer
          .connect(other)
          .withdraw(
            note.secret,
            note.nullifier,
            root,
            pathElements as any,
            pathIndices as any,
            ethers.ZeroAddress
          )
      ).to.be.revertedWith("PrivacyMixer: invalid recipient");
    });
  });

  describe("Multiple Deposits and Withdrawals", function () {
    it("should handle multiple deposits and correct withdrawals", async function () {
      const note1 = generateNote();
      const note2 = generateNote();

      // Two deposits
      await mixer.connect(depositor).deposit(note1.commitment, { value: DENOMINATION });
      await mixer.connect(depositor).deposit(note2.commitment, { value: DENOMINATION });

      // Compute proof for first deposit
      const proof1 = await computeMerkleProof(0, [
        note1.commitment,
        note2.commitment,
      ]);

      // Compute proof for second deposit
      const proof2 = await computeMerkleProof(1, [
        note1.commitment,
        note2.commitment,
      ]);

      // Withdraw first deposit
      await mixer
        .connect(other)
        .withdraw(
          note1.secret,
          note1.nullifier,
          proof1.root,
          proof1.pathElements as any,
          proof1.pathIndices as any,
          recipient.address
        );

      // Withdraw second deposit
      await mixer
        .connect(other)
        .withdraw(
          note2.secret,
          note2.nullifier,
          proof2.root,
          proof2.pathElements as any,
          proof2.pathIndices as any,
          recipient.address
        );

      // Both nullifiers should be spent
      expect(await mixer.isSpent(note1.nullifierHash)).to.be.true;
      expect(await mixer.isSpent(note2.nullifierHash)).to.be.true;
    });
  });

  describe("Root History Ring Buffer", function () {
    it("should track known roots across multiple deposits", async function () {
      const note1 = generateNote();
      const note2 = generateNote();

      await mixer.connect(depositor).deposit(note1.commitment, { value: DENOMINATION });
      const root1 = await mixer.root();

      await mixer.connect(depositor).deposit(note2.commitment, { value: DENOMINATION });
      const root2 = await mixer.root();

      // Both roots should be known
      expect(await mixer.isKnownRoot(root1)).to.be.true;
      expect(await mixer.isKnownRoot(root2)).to.be.true;
      expect(root1).to.not.equal(root2);
    });

    it("should allow withdrawal against a previous root", async function () {
      const note1 = generateNote();
      const note2 = generateNote();

      await mixer.connect(depositor).deposit(note1.commitment, { value: DENOMINATION });

      // Compute proof using root after first deposit only
      const proof1 = await computeMerkleProof(0, [note1.commitment]);
      const rootAfterFirstDeposit = proof1.root;

      // Make another deposit (changes the root)
      await mixer.connect(depositor).deposit(note2.commitment, { value: DENOMINATION });

      // The old root should still be known (in ring buffer)
      expect(await mixer.isKnownRoot(rootAfterFirstDeposit)).to.be.true;

      // Should still be able to withdraw with the old root
      await expect(
        mixer
          .connect(other)
          .withdraw(
            note1.secret,
            note1.nullifier,
            rootAfterFirstDeposit,
            proof1.pathElements as any,
            proof1.pathIndices as any,
            recipient.address
          )
      ).to.not.be.reverted;
    });
  });

  describe("Edge Cases", function () {
    it("should verify Merkle proof on-chain", async function () {
      const note = generateNote();

      await mixer.connect(depositor).deposit(note.commitment, { value: DENOMINATION });

      const { pathElements, pathIndices, root } = await computeMerkleProof(0, [
        note.commitment,
      ]);

      const isValid = await mixer.verifyMerkleProof(
        note.commitment,
        pathElements as any,
        pathIndices as any,
        root
      );
      expect(isValid).to.be.true;
    });

    it("should reject Merkle proof with wrong leaf", async function () {
      const note = generateNote();
      const fakeCommitment = ethers.keccak256(ethers.toUtf8Bytes("fake"));

      await mixer.connect(depositor).deposit(note.commitment, { value: DENOMINATION });

      const { pathElements, pathIndices, root } = await computeMerkleProof(0, [
        note.commitment,
      ]);

      const isValid = await mixer.verifyMerkleProof(
        fakeCommitment,
        pathElements as any,
        pathIndices as any,
        root
      );
      expect(isValid).to.be.false;
    });

    it("should correctly track deposit count", async function () {
      expect(await mixer.getDepositCount()).to.equal(0);

      const notes = [generateNote(), generateNote(), generateNote(), generateNote(), generateNote()];

      for (let i = 0; i < notes.length; i++) {
        await mixer.connect(depositor).deposit(notes[i].commitment, { value: DENOMINATION });
        expect(await mixer.getDepositCount()).to.equal(i + 1);
      }
    });
  });
});
