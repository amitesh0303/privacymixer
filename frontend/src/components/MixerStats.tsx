"use client";

import { useState, useEffect, useCallback } from "react";
import { ethers } from "ethers";
import { getMixerContract } from "@/lib/mixer";
import { CONTRACT_ADDRESSES, DENOMINATION_ETH } from "@/lib/constants";

interface MixerStatsProps {
  provider: ethers.BrowserProvider | null;
  chainId: number;
}

export default function MixerStats({ provider, chainId }: MixerStatsProps) {
  const [depositCount, setDepositCount] = useState<number>(0);
  const [contractBalance, setContractBalance] = useState<string>("0");
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const fetchStats = useCallback(async () => {
    if (!provider) return;

    const contractAddress = CONTRACT_ADDRESSES[chainId];
    if (!contractAddress) return;

    setIsLoading(true);
    try {
      const contract = getMixerContract(contractAddress, provider);

      const [count, balance] = await Promise.all([
        contract.getDepositCount(),
        provider.getBalance(contractAddress),
      ]);

      setDepositCount(Number(count));
      setContractBalance(ethers.formatEther(balance));
    } catch (err) {
      console.error("Failed to fetch stats:", err);
    } finally {
      setIsLoading(false);
    }
  }, [provider, chainId]);

  useEffect(() => {
    fetchStats();
    const interval = setInterval(fetchStats, 15000);
    return () => clearInterval(interval);
  }, [fetchStats]);

  const stats = [
    {
      label: "Total Deposits",
      value: isLoading ? "..." : depositCount.toString(),
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 11l5-5m0 0l5 5m-5-5v12" />
        </svg>
      ),
      color: "from-green-500 to-emerald-600",
    },
    {
      label: "Pool Balance",
      value: isLoading ? "..." : `${parseFloat(contractBalance).toFixed(2)} ETH`,
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
      color: "from-blue-500 to-indigo-600",
    },
    {
      label: "Denomination",
      value: `${DENOMINATION_ETH} ETH`,
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
        </svg>
      ),
      color: "from-purple-500 to-pink-600",
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {stats.map((stat) => (
        <div
          key={stat.label}
          className="bg-gray-800/50 backdrop-blur-sm border border-gray-700 rounded-xl p-4"
        >
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 bg-gradient-to-br ${stat.color} rounded-lg flex items-center justify-center text-white`}>
              {stat.icon}
            </div>
            <div>
              <p className="text-gray-400 text-sm">{stat.label}</p>
              <p className="text-white text-lg font-semibold">{stat.value}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
