import React, { useState } from 'react';
import { useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import StakingManagerABI from '../abis/StakingManager.json';
import VeritasTokenABI from '../abis/VeritasToken.json';
import { CONTRACTS } from '../config';
import { parseEther, formatEther } from 'viem';

export function StakingPanel({ address }) {
  const [stakeAmount, setStakeAmount] = useState('');
  
  // Read Stake
  const { data: stakedAmount, refetch: refetchStake } = useReadContract({
    address: CONTRACTS.StakingManager,
    abi: StakingManagerABI.abi,
    functionName: 'stakes', // Mapping is public getter
    args: [address],
    query: { enabled: !!address }
  });

  // Read Token Balance
  const { data: balance, refetch: refetchBalance } = useReadContract({
    address: CONTRACTS.VeritasToken,
    abi: VeritasTokenABI.abi,
    functionName: 'balanceOf',
    args: [address],
    query: { enabled: !!address }
  });
  
  // Read Allowance
  const { data: allowance, refetch: refetchAllowance } = useReadContract({
    address: CONTRACTS.VeritasToken,
    abi: VeritasTokenABI.abi,
    functionName: 'allowance',
    args: [address, CONTRACTS.StakingManager],
    query: { enabled: !!address }
  });

  const { data: hash, isPending, writeContract } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const handleAction = async (action) => {
    if (!stakeAmount) return;
    const amount = parseEther(stakeAmount);
    
    if (action === 'approve') {
        writeContract({
            address: CONTRACTS.VeritasToken,
            abi: VeritasTokenABI.abi,
            functionName: 'approve',
            args: [CONTRACTS.StakingManager, amount],
        });
    } else if (action === 'stake') {
        writeContract({
            address: CONTRACTS.StakingManager,
            abi: StakingManagerABI.abi,
            functionName: 'stake',
            args: [amount],
        });
    } else if (action === 'unstake') {
        writeContract({
            address: CONTRACTS.StakingManager,
            abi: StakingManagerABI.abi,
            functionName: 'unstake',
            args: [amount],
        });
    }
  };
  
  // Refresh on success
  if (isSuccess) {
      refetchStake();
      refetchBalance();
      refetchAllowance();
  }

  const needsApproval = allowance !== undefined && allowance < parseEther(stakeAmount || '0');

  return (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-purple-100">
      <h2 className="text-xl font-bold mb-4 flex items-center gap-2 text-purple-900">
        🥩 Staking Manager
      </h2>

      <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="bg-purple-50 p-4 rounded-lg">
              <span className="text-xs uppercase text-purple-500 font-bold">Your Balance</span>
              <div className="text-xl font-mono">{balance ? formatEther(balance) : '0'} VERITAS</div>
          </div>
          <div className="bg-green-50 p-4 rounded-lg">
              <span className="text-xs uppercase text-green-600 font-bold">Staked Amount</span>
              <div className="text-xl font-mono">{stakedAmount ? formatEther(stakedAmount) : '0'} VERITAS</div>
          </div>
      </div>

      <div className="flex flex-col gap-3">
        <input 
            type="number" 
            placeholder="Amount" 
            className="border p-2 rounded text-sm" 
            value={stakeAmount}
            onChange={(e) => setStakeAmount(e.target.value)}
        />
        
        <div className="flex gap-2">
            {needsApproval ? (
                <button 
                    onClick={() => handleAction('approve')}
                    disabled={isPending || isConfirming}
                    className="flex-1 bg-yellow-500 text-white py-2 rounded text-sm hover:bg-yellow-600 disabled:opacity-50"
                >
                    {isPending ? 'Approving...' : 'Approve'}
                </button>
            ) : (
                <button 
                    onClick={() => handleAction('stake')}
                    disabled={isPending || isConfirming || !stakeAmount}
                    className="flex-1 bg-purple-600 text-white py-2 rounded text-sm hover:bg-purple-700 disabled:opacity-50"
                >
                    {isPending ? 'Staking...' : 'Stake'}
                </button>
            )}
            
            <button 
                onClick={() => handleAction('unstake')}
                disabled={isPending || isConfirming || !stakeAmount}
                className="flex-1 border border-red-500 text-red-500 py-2 rounded text-sm hover:bg-red-50 disabled:opacity-50"
            >
                {isPending ? 'Unstaking...' : 'Unstake'}
            </button>
        </div>
      </div>
    </div>
  );
}
