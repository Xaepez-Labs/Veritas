import React, { useState } from 'react';
import { useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import GovernanceABI from '../abis/Governance.json';
import { CONTRACTS } from '../config';

export function GovernancePanel() {
  const [proposalId, setProposalId] = useState('');
  
  // Read proposal count
  const { data: count } = useReadContract({
    address: CONTRACTS.Governance,
    abi: GovernanceABI.abi,
    functionName: 'proposalCount',
  });

  const { data: hash, isPending, writeContract } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const handleVote = (support) => {
    if (!proposalId) return;
    writeContract({
        address: CONTRACTS.Governance,
        abi: GovernanceABI.abi,
        functionName: 'vote',
        args: [BigInt(proposalId), support],
    });
  };

  return (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-orange-100">
      <h2 className="text-xl font-bold mb-4 flex items-center gap-2 text-orange-900">
        ⚖️ Governance
      </h2>

      <div className="mb-4">
          <div className="text-sm text-gray-500 uppercase font-bold">Total Proposals</div>
          <div className="text-2xl font-mono">{count ? count.toString() : '0'}</div>
      </div>

      <div className="flex flex-col gap-3">
        <input 
            type="number" 
            placeholder="Proposal ID" 
            className="border p-2 rounded text-sm" 
            value={proposalId}
            onChange={(e) => setProposalId(e.target.value)}
        />
        
        <div className="flex gap-2">
            <button 
                onClick={() => handleVote(true)}
                disabled={isPending || isConfirming || !proposalId}
                className="flex-1 bg-green-600 text-white py-2 rounded text-sm hover:bg-green-700 disabled:opacity-50"
            >
                {isPending ? 'Voting...' : 'Vote For'}
            </button>
            <button 
                onClick={() => handleVote(false)}
                disabled={isPending || isConfirming || !proposalId}
                className="flex-1 bg-red-600 text-white py-2 rounded text-sm hover:bg-red-700 disabled:opacity-50"
            >
                {isPending ? 'Voting...' : 'Vote Against'}
            </button>
        </div>
        
        {isSuccess && <div className="text-orange-600 text-xs font-bold">Vote Cast Successfully!</div>}
      </div>
    </div>
  );
}
