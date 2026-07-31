"use client";

import { useState, useEffect, useCallback } from "react";
import { ethers } from "ethers";
import { NETWORKS } from "@/lib/constants";

interface WalletConnectProps {
  onConnect: (provider: ethers.BrowserProvider, signer: ethers.Signer, address: string) => void;
  onDisconnect: () => void;
}

export default function WalletConnect({ onConnect, onDisconnect }: WalletConnectProps) {
  const [address, setAddress] = useState<string>("");
  const [chainId, setChainId] = useState<number>(0);
  const [balance, setBalance] = useState<string>("0");
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string>("");

  const updateBalance = useCallback(async (provider: ethers.BrowserProvider, addr: string) => {
    try {
      const bal = await provider.getBalance(addr);
      setBalance(ethers.formatEther(bal));
    } catch {
      setBalance("0");
    }
  }, []);

  const connectWallet = async () => {
    setError("");
    setIsConnecting(true);

    try {
      if (!window.ethereum) {
        throw new Error("MetaMask is not installed. Please install MetaMask to continue.");
      }

      const provider = new ethers.BrowserProvider(window.ethereum);
      await provider.send("eth_requestAccounts", []);
      const signer = await provider.getSigner();
      const addr = await signer.getAddress();
      const network = await provider.getNetwork();
      const chain = Number(network.chainId);

      setAddress(addr);
      setChainId(chain);
      await updateBalance(provider, addr);

      onConnect(provider, signer, addr);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to connect wallet";
      setError(message);
    } finally {
      setIsConnecting(false);
    }
  };

  const disconnectWallet = () => {
    setAddress("");
    setChainId(0);
    setBalance("0");
    onDisconnect();
  };

  useEffect(() => {
    if (!window.ethereum) return;

    const handleAccountsChanged = (...args: unknown[]) => {
      const accounts = args[0] as string[];
      if (accounts.length === 0) {
        disconnectWallet();
      } else {
        setAddress(accounts[0]);
      }
    };

    const handleChainChanged = () => {
      window.location.reload();
    };

    window.ethereum.on("accountsChanged", handleAccountsChanged);
    window.ethereum.on("chainChanged", handleChainChanged);

    return () => {
      window.ethereum?.removeListener("accountsChanged", handleAccountsChanged);
      window.ethereum?.removeListener("chainChanged", handleChainChanged);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const networkName = NETWORKS[chainId]?.name || `Chain ${chainId}`;

  const formatAddress = (addr: string) => {
    return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
  };

  return (
    <div className="bg-gray-800/50 backdrop-blur-sm border border-gray-700 rounded-xl p-6">
      {!address ? (
        <div className="text-center">
          <h3 className="text-lg font-semibold text-white mb-3">Connect Your Wallet</h3>
          <p className="text-gray-400 text-sm mb-4">
            Connect your MetaMask wallet to interact with the Privacy Mixer
          </p>
          <button
            onClick={connectWallet}
            disabled={isConnecting}
            className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 disabled:from-gray-600 disabled:to-gray-600 text-white font-medium py-3 px-6 rounded-lg transition-all duration-200 transform hover:scale-[1.02]"
          >
            {isConnecting ? (
              <span className="flex items-center justify-center gap-2">
                <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Connecting...
              </span>
            ) : (
              "Connect MetaMask"
            )}
          </button>
          {error && (
            <p className="mt-3 text-red-400 text-sm">{error}</p>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 bg-green-400 rounded-full animate-pulse" />
              <span className="text-green-400 text-sm font-medium">Connected</span>
            </div>
            <button
              onClick={disconnectWallet}
              className="text-gray-400 hover:text-red-400 text-sm transition-colors"
            >
              Disconnect
            </button>
          </div>
          <div className="bg-gray-900/50 rounded-lg p-3 space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-gray-400 text-sm">Address</span>
              <span className="text-white font-mono text-sm">{formatAddress(address)}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-400 text-sm">Network</span>
              <span className="text-blue-400 text-sm">{networkName}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-400 text-sm">Balance</span>
              <span className="text-white text-sm">{parseFloat(balance).toFixed(4)} ETH</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
