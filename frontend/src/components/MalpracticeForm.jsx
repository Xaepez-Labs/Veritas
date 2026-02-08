import React from 'react';
import { useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import ServiceRegistryABI from '../abis/ServiceRegistry.json';
import { CONTRACTS } from '../config';

export function MalpracticeForm() {
  const { data: hash, isPending, writeContract } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const handleReport = (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const user = formData.get('user');
    const reason = formData.get('reason');
    
    writeContract({
      address: CONTRACTS.ServiceRegistry,
      abi: ServiceRegistryABI.abi,
      functionName: 'reportMalpractice',
      args: [user, reason],
    });
  };

  return (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-red-100">
      <h2 className="text-xl font-bold mb-4 flex items-center gap-2 text-red-700">
        🚨 Report Malpractice
      </h2>

      <form onSubmit={handleReport} className="flex flex-col gap-3">
        <input name="user" placeholder="Offender Address (0x...)" className="border p-2 rounded text-sm" required />
        <textarea name="reason" placeholder="Reason for reporting..." className="border p-2 rounded text-sm" rows="3" required />
        
        <button 
          type="submit" 
          disabled={isPending || isConfirming}
          className="bg-red-600 text-white py-2 rounded text-sm hover:bg-red-700 disabled:opacity-50"
        >
          {isPending ? 'Reporting...' : isConfirming ? 'Slashing...' : 'Submit Report & Slash'}
        </button>
        
        {isSuccess && <div className="text-red-600 text-xs font-bold">Report Submitted & User Slashed!</div>}
      </form>
    </div>
  );
}
