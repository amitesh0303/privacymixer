"use client";

import { useState } from "react";
import { ethers } from "ethers";
import WalletConnect from "@/components/WalletConnect";
import Deposit from "@/components/Deposit";
import Withdraw from "@/components/Withdraw";
import MixerStats from "@/components/MixerStats";

export default function Home() {
  const [provider, setProvider] = useState<ethers.BrowserProvider | null>(null);
  const [signer, setSigner] = useState<ethers.Signer | null>(null);
  const [chainId, setChainId] = useState<number>(31337);
  const [activeTab, setActiveTab] = useState<"deposit" | "withdraw">("deposit");

  const handleConnect = async (
    newProvider: ethers.BrowserProvider,
    newSigner: ethers.Signer,
  ) => {
    setProvider(newProvider);
    setSigner(newSigner);
    const network = await newProvider.getNetwork();
    setChainId(Number(network.chainId));
  };

  const handleDisconnect = () => {
    setProvider(null);
    setSigner(null);
  };

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      {/* Background gradient effects */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-purple-600/10 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-emerald-600/5 rounded-full blur-3xl" />
      </div>

      <div className="relative z-10">
        {/* Header */}
        <header className="border-b border-gray-800/50 backdrop-blur-sm">
          <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-blue-600 rounded-xl flex items-center justify-center">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              </div>
              <div>
                <h1 className="text-xl font-bold bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent">
                  Privacy Mixer
                </h1>
                <p className="text-gray-500 text-xs">Decentralized Transaction Privacy</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <a
                href="https://github.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-gray-400 hover:text-white transition-colors"
              >
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                  <path fillRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" clipRule="evenodd" />
                </svg>
              </a>
            </div>
          </div>
        </header>

        {/* Main content */}
        <main className="max-w-6xl mx-auto px-4 py-8">
          {/* Hero section */}
          <div className="text-center mb-10">
            <h2 className="text-4xl md:text-5xl font-bold mb-4">
              <span className="bg-gradient-to-r from-purple-400 via-blue-400 to-emerald-400 bg-clip-text text-transparent">
                Private Transactions
              </span>
              <br />
              <span className="text-white">on Ethereum</span>
            </h2>
            <p className="text-gray-400 text-lg max-w-2xl mx-auto">
              Break the on-chain link between source and destination addresses using cryptographic commitments and Merkle proofs.
            </p>
          </div>

          {/* Stats */}
          <div className="mb-8">
            <MixerStats provider={provider} chainId={chainId} />
          </div>

          {/* Wallet and Actions */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Wallet section */}
            <div className="lg:col-span-1">
              <WalletConnect
                onConnect={handleConnect}
                onDisconnect={handleDisconnect}
              />

              {/* How it works */}
              <div className="mt-6 bg-gray-800/30 border border-gray-700/50 rounded-xl p-5">
                <h4 className="text-white font-medium mb-3">How It Works</h4>
                <ol className="space-y-2 text-sm text-gray-400">
                  <li className="flex gap-2">
                    <span className="text-purple-400 font-mono">1.</span>
                    Deposit 0.1 ETH and receive a secret note
                  </li>
                  <li className="flex gap-2">
                    <span className="text-purple-400 font-mono">2.</span>
                    Wait for other deposits to increase anonymity
                  </li>
                  <li className="flex gap-2">
                    <span className="text-purple-400 font-mono">3.</span>
                    Withdraw using your note to any address
                  </li>
                  <li className="flex gap-2">
                    <span className="text-purple-400 font-mono">4.</span>
                    The link between deposit and withdrawal is broken
                  </li>
                </ol>
              </div>
            </div>

            {/* Actions section */}
            <div className="lg:col-span-2 space-y-4">
              {/* Tab switcher */}
              <div className="flex bg-gray-800/50 border border-gray-700 rounded-xl p-1">
                <button
                  onClick={() => setActiveTab("deposit")}
                  className={`flex-1 py-2.5 px-4 rounded-lg text-sm font-medium transition-all ${
                    activeTab === "deposit"
                      ? "bg-gradient-to-r from-green-600 to-emerald-600 text-white shadow-lg"
                      : "text-gray-400 hover:text-white"
                  }`}
                >
                  Deposit
                </button>
                <button
                  onClick={() => setActiveTab("withdraw")}
                  className={`flex-1 py-2.5 px-4 rounded-lg text-sm font-medium transition-all ${
                    activeTab === "withdraw"
                      ? "bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-lg"
                      : "text-gray-400 hover:text-white"
                  }`}
                >
                  Withdraw
                </button>
              </div>

              {/* Active component */}
              {activeTab === "deposit" ? (
                <Deposit signer={signer} chainId={chainId} />
              ) : (
                <Withdraw signer={signer} provider={provider} chainId={chainId} />
              )}
            </div>
          </div>

          {/* Security notice */}
          <div className="mt-12 bg-yellow-900/10 border border-yellow-800/30 rounded-xl p-6">
            <div className="flex items-start gap-3">
              <svg className="w-6 h-6 text-yellow-500 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
              <div>
                <h4 className="text-yellow-400 font-medium mb-1">Security Disclaimer</h4>
                <p className="text-yellow-200/70 text-sm">
                  This is a portfolio demonstration project. It has NOT been audited and should NOT be used with real funds on mainnet.
                  The smart contracts use a simplified proof system for educational purposes. Always do your own research before interacting with any DeFi protocol.
                </p>
              </div>
            </div>
          </div>
        </main>

        {/* Footer */}
        <footer className="border-t border-gray-800/50 mt-16">
          <div className="max-w-6xl mx-auto px-4 py-6 flex items-center justify-between">
            <p className="text-gray-500 text-sm">Privacy Mixer - Portfolio Project</p>
            <p className="text-gray-600 text-xs">Built with Next.js, Ethers.js, Solidity</p>
          </div>
        </footer>
      </div>
    </div>
  );
}
