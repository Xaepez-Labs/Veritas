import React, { useState } from 'react';
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import CreditMarketABI from '../abis/CreditMarket.json';
import TokenABI from '../abis/VeritasToken.json';
import { CONTRACTS } from '../config';
import { parseEther, formatEther } from 'viem';

export function CreditPanel() {
  const { address } = useAccount();
  const [depositAmount, setDepositAmount] = useState('');
  const [borrowAmount, setBorrowAmount] = useState('');
  const [repayAmount, setRepayAmount] = useState('');

  // Reads
  const { data: collateral } = useReadContract({
    address: CONTRACTS.CreditMarket,
    abi: CreditMarketABI.abi,
    functionName: 'collateral',
    args: [address],
    watch: true
  });

  const { data: debt } = useReadContract({
    address: CONTRACTS.CreditMarket,
    abi: CreditMarketABI.abi,
    functionName: 'debt',
    args: [address],
    watch: true
  });

  const { data: maxBorrow } = useReadContract({
    address: CONTRACTS.CreditMarket,
    abi: CreditMarketABI.abi,
    functionName: 'getMaxBorrow',
    args: [address],
    watch: true
  });

  // Writes
  const { writeContract: writeApprove } = useWriteContract();
  const { data: hash, isPending, writeContract } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const handleDeposit = () => {
      writeContract({
          address: CONTRACTS.CreditMarket,
          abi: CreditMarketABI.abi,
          functionName: 'depositETH',
          value: parseEther(depositAmount)
      });
  };

  const handleBorrow = () => {
      writeContract({
          address: CONTRACTS.CreditMarket,
          abi: CreditMarketABI.abi,
          functionName: 'borrow',
          args: [parseEther(borrowAmount)]
      });
  };

  const handleApprove = () => {
      writeApprove({
          address: CONTRACTS.VeritasToken,
          abi: TokenABI.abi,
          functionName: 'approve',
          args: [CONTRACTS.CreditMarket, parseEther(repayAmount)] 
      });
  };

  const handleRepay = () => {
      writeContract({
          address: CONTRACTS.CreditMarket,
          abi: CreditMarketABI.abi,
          functionName: 'repay',
          args: [parseEther(repayAmount)]
      });
  };

  const maxBorrowVal = maxBorrow ? formatEther(maxBorrow) : '0';
  const collateralVal = collateral ? formatEther(collateral) : '0';
  const debtVal = debt ? formatEther(debt) : '0';

  return (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 mt-6 border-l-4 border-l-yellow-500">
      <h2 className="text-xl font-bold mb-4 flex items-center gap-2 text-yellow-700">
        🏦 Reputation Credit Market
      </h2>
      
      <div className="grid grid-cols-3 gap-4 mb-6">
          <div className="bg-yellow-50 p-3 rounded text-center">
              <div className="text-xs text-gray-500 font-bold uppercase">Collateral</div>
              <div className="text-lg font-bold text-yellow-800">{Number(collateralVal).toFixed(4)} ETH</div>
          </div>
          <div className="bg-red-50 p-3 rounded text-center">
              <div className="text-xs text-gray-500 font-bold uppercase">Debt</div>
              <div className="text-lg font-bold text-red-800">{Number(debtVal).toFixed(2)} VERITAS</div>
          </div>
          <div className="bg-green-50 p-3 rounded text-center">
              <div className="text-xs text-gray-500 font-bold uppercase">Borrow Power</div>
              <div className="text-lg font-bold text-green-800">{Number(maxBorrowVal).toFixed(2)} VERITAS</div>
          </div>
      </div>

      <div className="space-y-4">
          {/* Deposit */}
          <div className="flex gap-2">
              <input 
                 className="flex-1 border p-2 rounded text-sm"
                 placeholder="Deposit ETH Amount"
                 value={depositAmount}
                 onChange={(e) => setDepositAmount(e.target.value)}
              />
              <button 
                onClick={handleDeposit}
                className="bg-yellow-600 text-white px-4 rounded text-sm font-bold hover:bg-yellow-700"
              >
                  Deposit
              </button>
          </div>

          {/* Borrow */}
          <div className="flex gap-2">
              <input 
                 className="flex-1 border p-2 rounded text-sm"
                 placeholder="Borrow VERITAS Amount"
                 value={borrowAmount}
                 onChange={(e) => setBorrowAmount(e.target.value)}
              />
              <button 
                onClick={handleBorrow}
                className="bg-green-600 text-white px-4 rounded text-sm font-bold hover:bg-green-700"
              >
                  Borrow
              </button>
          </div>

          {/* Repay */}
          <div className="flex gap-2">
              <input 
                 className="flex-1 border p-2 rounded text-sm"
                 placeholder="Repay VERITAS Amount"
                 value={repayAmount}
                 onChange={(e) => setRepayAmount(e.target.value)}
              />
              <button onClick={handleApprove} className="bg-gray-200 text-gray-800 px-4 rounded text-xs font-bold hover:bg-gray-300">
                  Approve
              </button>
              <button 
                onClick={handleRepay}
                className="bg-blue-600 text-white px-4 rounded text-sm font-bold hover:bg-blue-700"
              >
                  Repay
              </button>
          </div>
      </div>
    </div>
  );
}
