import React, { useState } from 'react';
import { useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import TrustIDABI from '../abis/TrustID.json';
import { CONTRACTS } from '../config';

export function ReputationCheck() {
  const [targetAddress, setTargetAddress] = useState('');
  
  const { data: score, refetch } = useReadContract({
    address: CONTRACTS.TrustID,
    abi: TrustIDABI.abi,
    functionName: 'score',
    args: [targetAddress],
    query: {
      enabled: !!targetAddress && targetAddress.startsWith('0x') && targetAddress.length === 42
    }
  });

  const { data: hash, isPending, writeContract } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const handleModify = (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const amount = formData.get('amount');
    
    writeContract({
      address: CONTRACTS.TrustID,
      abi: TrustIDABI.abi,
      functionName: 'modifyScore',
      args: [targetAddress, BigInt(amount)],
    });
  };

  return (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
      <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
        🆔 TrustID Score
      </h2>

      <div className="mb-6">
        <input 
          type="text" 
          placeholder="User Address (0x...)" 
          className="w-full border p-2 rounded text-sm mb-2"
          value={targetAddress}
          onChange={(e) => setTargetAddress(e.target.value)}
        />
        <div className="bg-blue-50 p-4 rounded-lg text-center">
          <span className="text-gray-500 text-xs uppercase block mb-1">Current Reputation</span>
          <span className="text-3xl font-bold text-blue-900">
            {score !== undefined ? score.toString() : '-'}
          </span>
        </div>
      </div>

      {/* Modify Score Form */}
      <div className="border-t pt-4">
        <h3 className="text-sm font-semibold text-gray-500 mb-2 uppercase tracking-wider">Modify Score (Service Only)</h3>
        <form onSubmit={handleModify} className="flex gap-2">
          <input 
            type="number" 
            name="amount" 
            placeholder="+/- Delta" 
            className="flex-1 border p-2 rounded text-sm" 
            required 
          />
          <button 
            type="submit" 
            disabled={!targetAddress || isPending || isConfirming}
            className="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700 disabled:opacity-50"
          >
            {isPending ? '...' : 'Update'}
          </button>
        </form>
        {isSuccess && <div className="text-green-600 text-xs mt-2">Score Updated!</div>}
      </div>
    </div>
  );
}
