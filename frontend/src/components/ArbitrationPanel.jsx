import React, { useState } from 'react';
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import ArbitrationABI from '../abis/ArbitrationCourt.json';
import TokenABI from '../abis/VeritasToken.json';
import { CONTRACTS } from '../config';
import { parseEther } from 'viem';

export function ArbitrationPanel() {
  const { address } = useAccount();
  const [defendant, setDefendant] = useState('');
  const [evidence, setEvidence] = useState('');
  
  const { data: nextId } = useReadContract({
    address: CONTRACTS.ArbitrationCourt,
    abi: ArbitrationABI.abi,
    functionName: 'nextDisputeId',
    watch: true
  });

  const { writeContract: writeApprove } = useWriteContract();
  
  const { data: hash, isPending, writeContract } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const handleApprove = () => {
      writeApprove({
          address: CONTRACTS.VeritasToken,
          abi: TokenABI.abi,
          functionName: 'approve',
          args: [CONTRACTS.ArbitrationCourt, parseEther("100")] 
      });
  }

  const handleCreate = () => {
    writeContract({
      address: CONTRACTS.ArbitrationCourt,
      abi: ArbitrationABI.abi,
      functionName: 'createDispute',
      args: [defendant, evidence],
    });
  };

  return (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 mt-6 border-l-4 border-l-red-500">
      <h2 className="text-xl font-bold mb-4 flex items-center gap-2 text-red-700">
        ⚖️ Arbitration Court
      </h2>
      
      <div className="mb-6 space-y-3 bg-red-50 p-4 rounded-lg">
        <h3 className="text-sm font-bold text-red-800 uppercase">File a Dispute (Cost: 10 VERITAS)</h3>
        <div className="flex flex-col gap-2">
          <input 
            className="border p-2 rounded text-sm"
            placeholder="Defendant Address (0x...)"
            value={defendant}
            onChange={(e) => setDefendant(e.target.value)}
          />
          <input 
            className="border p-2 rounded text-sm"
            placeholder="Evidence URL (IPFS...)"
            value={evidence}
            onChange={(e) => setEvidence(e.target.value)}
          />
          <div className="flex gap-2 mt-2">
            <button onClick={handleApprove} className="bg-gray-200 text-gray-800 px-4 py-2 rounded text-xs font-bold hover:bg-gray-300">
                1. Approve Tokens
            </button>
            <button 
                onClick={handleCreate}
                disabled={isPending || isConfirming || !defendant}
                className="bg-red-600 text-white px-4 py-2 rounded text-xs font-bold hover:bg-red-700 disabled:opacity-50"
            >
                {isPending ? '...' : '2. File Dispute'}
            </button>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider">Active Disputes</h3>
        {nextId !== undefined && Number(nextId) > 0 ? (
           <DisputeList maxId={Number(nextId)} />
        ) : (
           <p className="text-sm text-gray-400">No disputes active.</p>
        )}
      </div>
    </div>
  );
}

function DisputeList({ maxId }) {
    const ids = Array.from({length: Math.min(maxId, 3)}, (_, i) => maxId - 1 - i);
    return (
        <div className="space-y-3">
            {ids.map(id => <DisputeItem key={id} id={id} />)}
        </div>
    );
}

function DisputeItem({ id }) {
    const { data: dispute } = useReadContract({
        address: CONTRACTS.ArbitrationCourt,
        abi: ArbitrationABI.abi,
        functionName: 'disputes',
        args: [id],
        watch: true
    });
    
    const { writeContract } = useWriteContract();

    const handleVote = (option) => {
        writeContract({
            address: CONTRACTS.ArbitrationCourt,
            abi: ArbitrationABI.abi,
            functionName: 'vote',
            args: [id, option]
        });
    };

    if (!dispute) return null;
    const [dId, plaintiff, defendant, evidence, fee, status, ruling, totalVotes] = dispute;

    const statusText = status === 0 ? "OPEN" : "RESOLVED";
    const rulingText = ["None", "Refused", "Plaintiff Wins", "Defendant Wins"][ruling];

    return (
        <div className="p-3 border rounded bg-white flex flex-col gap-2 shadow-sm">
            <div className="flex justify-between items-start">
                <span className={`text-xs font-bold px-2 py-1 rounded ${status === 0 ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>
                    {statusText}
                </span>
                <div className="text-xs text-gray-400">Case #{Number(dId)}</div>
            </div>
            
            <div className="text-xs grid grid-cols-2 gap-2 my-1">
                <div className="truncate"><span className="font-bold">Plaintiff:</span> {plaintiff}</div>
                <div className="truncate"><span className="font-bold">Defendant:</span> {defendant}</div>
            </div>
            <div className="text-xs italic text-gray-500 border-l-2 pl-2 truncate">{evidence}</div>

            {status === 0 ? (
                <div className="mt-2 grid grid-cols-3 gap-1">
                    <button onClick={() => handleVote(1)} className="bg-gray-200 text-xs py-1 rounded hover:bg-gray-300">Refuse</button>
                    <button onClick={() => handleVote(2)} className="bg-green-100 text-green-800 text-xs py-1 rounded hover:bg-green-200">Plaintiff</button>
                    <button onClick={() => handleVote(3)} className="bg-red-100 text-red-800 text-xs py-1 rounded hover:bg-red-200">Defendant</button>
                </div>
            ) : (
                <div className="mt-2 text-center text-sm font-bold bg-slate-50 p-2 rounded">
                    Ruling: {rulingText}
                </div>
            )}
        </div>
    )
}
