import React, { useState } from 'react';
import { useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import ScienceLabABI from '../abis/ScienceLab.json';
import { CONTRACTS } from '../config';

export function ScienceLab() {
  const [ipfsHash, setIpfsHash] = useState('');
  
  const { data: hash, isPending, writeContract } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const handleSubmit = (e) => {
    e.preventDefault();
    writeContract({
        address: CONTRACTS.ScienceLab,
        abi: ScienceLabABI.abi,
        functionName: 'submitPaper',
        args: [ipfsHash],
    });
  };

  return (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-teal-100">
      <h2 className="text-xl font-bold mb-4 flex items-center gap-2 text-teal-900">
        🧬 Science Lab
      </h2>

      <p className="text-sm text-gray-600 mb-4">
          External App Integration Demo. Requires TrustID Score &ge; 10.
      </p>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <input 
            type="text" 
            placeholder="IPFS Hash (Qm...)" 
            className="border p-2 rounded text-sm font-mono"
            value={ipfsHash}
            onChange={(e) => setIpfsHash(e.target.value)}
            required
        />
        
        <button 
            type="submit" 
            disabled={isPending || isConfirming || !ipfsHash}
            className="bg-teal-600 text-white py-2 rounded text-sm hover:bg-teal-700 disabled:opacity-50"
        >
            {isPending ? 'Publishing...' : 'Submit Paper'}
        </button>
        
        {isSuccess && <div className="text-teal-600 text-xs font-bold">Paper Published Successfully!</div>}
      </form>
    </div>
  );
}
