"use client";

import { useState } from "react";
import { ethers } from "ethers";
import {
  decodeNote,
  computeCommitment,
  computeNullifierHash,
  getDepositEvents,
  generateMerkleProofOptimized,
  getMixerContract,
  padProofArrays,
} from "@/lib/mixer";
import { CONTRACT_ADDRESSES, DENOMINATION_ETH } from "@/lib/constants";

interface WithdrawProps {
  signer: ethers.Signer | null;
  provider: ethers.BrowserProvider | null;
  chainId: number;
}

export default function Withdraw({ signer, provider, chainId }: WithdrawProps) {
  const [note, setNote] = useState<string>("");
  const [recipientAddress, setRecipientAddress] = useState<string>("");
  const [isWithdrawing, setIsWithdrawing] = useState(false);
  const [txHash, setTxHash] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [step, setStep] = useState<string>("");

  const handleWithdraw = async () => {
    if (!signer || !provider) {
      setError("Please connect your wallet first");
      return;
    }

    const contractAddress = CONTRACT_ADDRESSES[chainId];
    if (!contractAddress) {
      setError("Contract not deployed on this network");
      return;
    }

    if (!note.trim()) {
      setError("Please enter your secret note");
      return;
    }

    // Validate recipient address
    const recipient = recipientAddress.trim() || (await signer.getAddress());
    if (!ethers.isAddress(recipient)) {
      setError("Invalid recipient address");
      return;
    }

    setError("");
    setIsWithdrawing(true);

    try {
      // Decode the note
      setStep("Decoding note...");
      const { secret, nullifier } = decodeNote(note.trim());

      // Compute commitment and nullifier hash
      setStep("Computing commitment...");
      const commitment = computeCommitment(secret, nullifier);
      const nullifierHash = computeNullifierHash(nullifier);

      // Get contract instance
      const contract = getMixerContract(contractAddress, provider);

      // Check if nullifier has already been spent
      const isSpent = await contract.isSpent(nullifierHash);
      if (isSpent) {
        throw new Error("This note has already been spent");
      }

      // Verify commitment exists
      const commitmentExists = await contract.commitments(commitment);
      if (!commitmentExists) {
        throw new Error("Commitment not found on-chain. The note may be invalid.");
      }

      // Fetch deposit events and generate Merkle proof
      setStep("Fetching deposit events...");
      const deposits = await getDepositEvents(contract);

      setStep("Generating Merkle proof...");
      const { root, pathElements, pathIndices } = generateMerkleProofOptimized(
        deposits,
        commitment
      );

      // Verify root is known
      const isKnownRoot = await contract.isKnownRoot(root);
      if (!isKnownRoot) {
        throw new Error("Computed Merkle root is not recognized by the contract");
      }

      // Pad proof arrays to TREE_DEPTH
      const { paddedElements, paddedIndices } = padProofArrays(pathElements, pathIndices);

      // Execute withdrawal
      setStep("Submitting withdrawal...");
      const contractWithSigner = getMixerContract(contractAddress, signer);
      const tx = await contractWithSigner.withdraw(
        nullifierHash,
        commitment,
        root,
        paddedElements,
        paddedIndices,
        recipient
      );

      setStep("Waiting for confirmation...");
      const receipt = await tx.wait();
      setTxHash(receipt.hash);
      setStep("done");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Withdrawal failed";
      if (message.includes("user rejected")) {
        setError("Transaction was rejected by user");
      } else {
        setError(message.length > 200 ? message.slice(0, 200) + "..." : message);
      }
      setStep("");
    } finally {
      setIsWithdrawing(false);
    }
  };

  const resetForm = () => {
    setNote("");
    setRecipientAddress("");
    setTxHash("");
    setError("");
    setStep("");
  };

  return (
    <div className="bg-gray-800/50 backdrop-blur-sm border border-gray-700 rounded-xl p-6">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
          <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
          </svg>
        </div>
        <div>
          <h3 className="text-lg font-semibold text-white">Withdraw</h3>
          <p className="text-gray-400 text-sm">Withdraw {DENOMINATION_ETH} ETH using your secret note</p>
        </div>
      </div>

      {step === "done" && txHash ? (
        <div className="space-y-4">
          <div className="bg-green-900/30 border border-green-700 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <svg className="w-5 h-5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              <span className="text-green-400 font-medium">Withdrawal Successful!</span>
            </div>
            <p className="text-green-200 text-sm">
              {DENOMINATION_ETH} ETH has been sent to the recipient address.
            </p>
          </div>

          <div className="text-gray-400 text-sm">
            <span>Transaction: </span>
            <span className="font-mono text-blue-400">{txHash.slice(0, 10)}...{txHash.slice(-8)}</span>
          </div>

          <button
            onClick={resetForm}
            className="w-full bg-gray-700 hover:bg-gray-600 text-white py-2 px-4 rounded-lg transition-colors"
          >
            Make Another Withdrawal
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div>
            <label className="block text-gray-300 text-sm mb-2">Secret Note</label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Paste your secret note here..."
              className="w-full bg-gray-900/80 border border-gray-600 focus:border-purple-500 rounded-lg px-4 py-3 text-white text-sm placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-purple-500 resize-none font-mono"
              rows={3}
            />
          </div>

          <div>
            <label className="block text-gray-300 text-sm mb-2">
              Recipient Address <span className="text-gray-500">(optional - defaults to your wallet)</span>
            </label>
            <input
              type="text"
              value={recipientAddress}
              onChange={(e) => setRecipientAddress(e.target.value)}
              placeholder="0x..."
              className="w-full bg-gray-900/80 border border-gray-600 focus:border-purple-500 rounded-lg px-4 py-3 text-white text-sm placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-purple-500 font-mono"
            />
          </div>

          <div className="bg-blue-900/20 border border-blue-800/50 rounded-lg p-3">
            <p className="text-blue-300 text-sm">
              The withdrawal will reconstruct the Merkle proof from on-chain data and verify it against the contract.
            </p>
          </div>

          {error && (
            <div className="bg-red-900/30 border border-red-700 rounded-lg p-3">
              <p className="text-red-400 text-sm">{error}</p>
            </div>
          )}

          {step && step !== "done" && (
            <div className="bg-purple-900/20 border border-purple-800/50 rounded-lg p-3">
              <p className="text-purple-300 text-sm flex items-center gap-2">
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                {step}
              </p>
            </div>
          )}

          <button
            onClick={handleWithdraw}
            disabled={isWithdrawing || !signer || !note.trim()}
            className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 disabled:from-gray-600 disabled:to-gray-600 disabled:cursor-not-allowed text-white font-medium py-3 px-6 rounded-lg transition-all duration-200 transform hover:scale-[1.02]"
          >
            {!signer ? (
              "Connect Wallet to Withdraw"
            ) : isWithdrawing ? (
              "Processing..."
            ) : (
              `Withdraw ${DENOMINATION_ETH} ETH`
            )}
          </button>
        </div>
      )}
    </div>
  );
}
