import React, { useState } from 'react';
import { useAccount, useWriteContract, useWaitForTransactionReceipt, useReadContract } from 'wagmi';
import LegacyBridgeABI from '../abis/LegacyIdentityBridge.json';
import { CONTRACTS } from '../config';
import { encodePacked, keccak256 } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';

export function IdentityBridge() {
  const { address } = useAccount();
  const [web2Id, setWeb2Id] = useState('');
  const [signature, setSignature] = useState('');
  
  const { data: hasLinked } = useReadContract({
    address: CONTRACTS.LegacyIdentityBridge,
    abi: LegacyBridgeABI.abi,
    functionName: 'hasLinked',
    args: [address],
    query: { enabled: !!address }
  });

  const { data: hash, isPending, writeContract } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const handleGetSignature = async () => {
    if (!address || !web2Id) return;
    
    try {
        // Hardhat Account #0 Private Key (Deployer/Oracle)
        const account = privateKeyToAccount('0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80');
        
        // Message: Hash(userAddress, web2Id)
        const encoded = encodePacked(['address', 'string'], [address, web2Id]);
        const messageHash = keccak256(encoded);
        
        // Sign
        const sig = await account.signMessage({
          message: { raw: messageHash } 
        });
        
        setSignature(sig);
    } catch (e) {
        console.error("Signing error:", e);
        alert("Error generating signature");
    }
  };

  const handleLink = () => {
    writeContract({
      address: CONTRACTS.LegacyIdentityBridge,
      abi: LegacyBridgeABI.abi,
      functionName: 'linkIdentity',
      args: [signature, web2Id],
    });
  };

  return (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
      <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
        🌉 Legacy Bridge
      </h2>
      
      <div className="space-y-4">
        <div>
          <label className="text-xs text-gray-500 uppercase font-bold">Web2 Identity (Email/Handle)</label>
          <input 
            className="w-full border p-2 rounded text-sm mt-1"
            placeholder="alice@gmail.com"
            value={web2Id}
            onChange={(e) => setWeb2Id(e.target.value)}
          />
        </div>

        {hasLinked ? (
            <div className="p-3 bg-green-50 text-green-700 text-sm rounded">
                ✅ You have already linked an identity.
            </div>
        ) : (
            <>
                <button 
                    onClick={handleGetSignature}
                    disabled={!web2Id || !address}
                    className="w-full py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded text-sm font-semibold"
                >
                    1. Simulate Oracle Verification
                </button>
                
                {signature && (
                    <div className="text-xs break-all bg-gray-50 p-2 rounded text-gray-500">
                        Sig: {signature}
                    </div>
                )}

                <button 
                    onClick={handleLink}
                    disabled={!signature || isPending || isConfirming}
                    className="w-full py-2 bg-purple-600 hover:bg-purple-700 text-white rounded text-sm font-semibold disabled:opacity-50"
                >
                    {isPending ? 'Confirming...' : isConfirming ? 'Processing...' : '2. Link Identity (+50 Reputation)'}
                </button>
            </>
        )}
        
        {isSuccess && <div className="text-green-600 text-xs text-center">Identity Linked Successfully!</div>}
      </div>
    </div>
  );
}
