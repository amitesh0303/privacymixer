"use client";

import { useState } from "react";
import { ethers } from "ethers";
import {
  generateSecret,
  generateNullifier,
  computeCommitment,
  encodeNote,
  getMixerContract,
} from "@/lib/mixer";
import { CONTRACT_ADDRESSES, DENOMINATION_ETH } from "@/lib/constants";

interface DepositProps {
  signer: ethers.Signer | null;
  chainId: number;
}

export default function Deposit({ signer, chainId }: DepositProps) {
  const [isDepositing, setIsDepositing] = useState(false);
  const [note, setNote] = useState<string>("");
  const [txHash, setTxHash] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [step, setStep] = useState<"ready" | "generating" | "confirming" | "done">("ready");

  const handleDeposit = async () => {
    if (!signer) {
      setError("Please connect your wallet first");
      return;
    }

    const contractAddress = CONTRACT_ADDRESSES[chainId];
    if (!contractAddress) {
      setError("Contract not deployed on this network");
      return;
    }

    setError("");
    setIsDepositing(true);
    setStep("generating");

    try {
      // Generate secret and nullifier
      const secret = generateSecret();
      const nullifier = generateNullifier();

      // Compute commitment
      const commitment = computeCommitment(secret, nullifier);

      // Encode the note for the user to save
      const encodedNote = encodeNote(secret, nullifier);

      setStep("confirming");

      // Get contract and send transaction
      const contract = getMixerContract(contractAddress, signer);
      const tx = await contract.deposit(commitment, {
        value: ethers.parseEther(DENOMINATION_ETH),
      });

      // Wait for confirmation
      const receipt = await tx.wait();
      setTxHash(receipt.hash);
      setNote(encodedNote);
      setStep("done");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Deposit failed";
      if (message.includes("user rejected")) {
        setError("Transaction was rejected by user");
      } else if (message.includes("insufficient funds")) {
        setError("Insufficient ETH balance for deposit");
      } else {
        setError(message.length > 200 ? message.slice(0, 200) + "..." : message);
      }
      setStep("ready");
    } finally {
      setIsDepositing(false);
    }
  };

  const copyNote = () => {
    navigator.clipboard.writeText(note);
  };

  const resetForm = () => {
    setNote("");
    setTxHash("");
    setError("");
    setStep("ready");
  };

  return (
    <div className="bg-gray-800/50 backdrop-blur-sm border border-gray-700 rounded-xl p-6">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 bg-gradient-to-br from-green-500 to-emerald-600 rounded-lg flex items-center justify-center">
          <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
        </div>
        <div>
          <h3 className="text-lg font-semibold text-white">Deposit</h3>
          <p className="text-gray-400 text-sm">Deposit {DENOMINATION_ETH} ETH into the mixer</p>
        </div>
      </div>

      {step === "done" && note ? (
        <div className="space-y-4">
          <div className="bg-green-900/30 border border-green-700 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <svg className="w-5 h-5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              <span className="text-green-400 font-medium">Deposit Successful!</span>
            </div>
            <p className="text-green-200 text-sm">
              Your deposit has been confirmed. Save the note below - you will need it to withdraw your funds.
            </p>
          </div>

          <div className="bg-gray-900/80 border border-yellow-600/50 rounded-lg p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-yellow-400 text-sm font-medium">Your Secret Note</span>
              <button
                onClick={copyNote}
                className="text-blue-400 hover:text-blue-300 text-sm transition-colors"
              >
                Copy
              </button>
            </div>
            <p className="text-gray-300 font-mono text-xs break-all bg-gray-900 p-3 rounded">
              {note}
            </p>
            <p className="text-yellow-400/80 text-xs mt-2">
              WARNING: Save this note securely. Without it, you cannot withdraw your funds. Never share it with anyone.
            </p>
          </div>

          {txHash && (
            <div className="text-gray-400 text-sm">
              <span>Transaction: </span>
              <span className="font-mono text-blue-400">{txHash.slice(0, 10)}...{txHash.slice(-8)}</span>
            </div>
          )}

          <button
            onClick={resetForm}
            className="w-full bg-gray-700 hover:bg-gray-600 text-white py-2 px-4 rounded-lg transition-colors"
          >
            Make Another Deposit
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-gray-900/50 rounded-lg p-4 space-y-2">
            <div className="flex justify-between">
              <span className="text-gray-400 text-sm">Amount</span>
              <span className="text-white font-medium">{DENOMINATION_ETH} ETH</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400 text-sm">Network Fee</span>
              <span className="text-gray-300 text-sm">~Gas cost</span>
            </div>
          </div>

          <div className="bg-blue-900/20 border border-blue-800/50 rounded-lg p-3">
            <p className="text-blue-300 text-sm">
              A secret note will be generated for you after the deposit. This note is required to withdraw your funds later.
            </p>
          </div>

          {error && (
            <div className="bg-red-900/30 border border-red-700 rounded-lg p-3">
              <p className="text-red-400 text-sm">{error}</p>
            </div>
          )}

          <button
            onClick={handleDeposit}
            disabled={isDepositing || !signer}
            className="w-full bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 disabled:from-gray-600 disabled:to-gray-600 disabled:cursor-not-allowed text-white font-medium py-3 px-6 rounded-lg transition-all duration-200 transform hover:scale-[1.02]"
          >
            {!signer ? (
              "Connect Wallet to Deposit"
            ) : isDepositing ? (
              <span className="flex items-center justify-center gap-2">
                <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                {step === "generating" ? "Generating Proof..." : "Confirming Transaction..."}
              </span>
            ) : (
              `Deposit ${DENOMINATION_ETH} ETH`
            )}
          </button>
        </div>
      )}
    </div>
  );
}
