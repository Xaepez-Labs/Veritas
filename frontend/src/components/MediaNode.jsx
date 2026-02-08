import React, { useState, useEffect } from 'react';
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import MediaNodeABI from '../abis/MediaNode.json';
import { CONTRACTS } from '../config';

export function MediaNode() {
  const { address } = useAccount();
  const [url, setUrl] = useState('');
  
  const { data: nextId } = useReadContract({
    address: CONTRACTS.MediaNode,
    abi: MediaNodeABI.abi,
    functionName: 'nextContentId',
    watch: true
  });

  const { data: hash, isPending, writeContract } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const handleRegister = () => {
    writeContract({
      address: CONTRACTS.MediaNode,
      abi: MediaNodeABI.abi,
      functionName: 'registerContent',
      args: [url],
    });
  };

  useEffect(() => {
    if (isSuccess) setUrl('');
  }, [isSuccess]);

  return (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
      <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
        🎥 Media Verification Node
      </h2>
      
      <div className="mb-6 space-y-2">
        <label className="text-xs text-gray-500 uppercase font-bold">Register New Content</label>
        <div className="flex gap-2">
          <input 
            className="flex-1 border p-2 rounded text-sm"
            placeholder="https://example.com/news/123"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
          <button 
             onClick={handleRegister}
             disabled={isPending || isConfirming || !url}
             className="bg-black text-white px-4 rounded text-sm disabled:opacity-50"
          >
             {isPending ? '...' : 'Register'}
          </button>
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider">Latest Submissions</h3>
        {nextId !== undefined && Number(nextId) > 0 ? (
           <ContentList maxId={Number(nextId)} />
        ) : (
           <p className="text-sm text-gray-400">No content registered yet.</p>
        )}
      </div>
    </div>
  );
}

function ContentList({ maxId }) {
    // Show last 3 items
    const ids = Array.from({length: Math.min(maxId, 3)}, (_, i) => maxId - 1 - i);
    return (
        <div className="space-y-3">
            {ids.map(id => <ContentItem key={id} id={id} />)}
        </div>
    );
}

function ContentItem({ id }) {
    const { data: content } = useReadContract({
        address: CONTRACTS.MediaNode,
        abi: MediaNodeABI.abi,
        functionName: 'contents',
        args: [id],
        watch: true
    });
    
    const { writeContract } = useWriteContract();

    const handleVote = (isReal) => {
        writeContract({
            address: CONTRACTS.MediaNode,
            abi: MediaNodeABI.abi,
            functionName: 'voteContent',
            args: [id, isReal]
        });
    };

    if (!content) return null;
    // Struct: id, submitter, url, trueVotes, falseVotes, verified, rejected
    const [_, submitter, url, trueVotes, falseVotes, verified, rejected] = content;

    return (
        <div className="p-3 border rounded bg-gray-50 flex flex-col gap-2">
            <div className="flex justify-between items-start">
                <div className="text-sm font-medium truncate w-2/3" title={url}>{url}</div>
                <div className="text-xs text-gray-400">ID: {id}</div>
            </div>
            
            <div className="flex gap-4 text-xs">
                <span className="text-green-600 font-bold">Real: {Number(trueVotes)}</span>
                <span className="text-red-600 font-bold">Fake: {Number(falseVotes)}</span>
            </div>

            {verified ? (
                <div className="text-xs bg-green-100 text-green-800 p-2 rounded text-center font-bold border border-green-200">
                    ✅ VERIFIED REAL
                </div>
            ) : rejected ? (
                <div className="text-xs bg-red-100 text-red-800 p-2 rounded text-center font-bold border border-red-200">
                    ❌ VERIFIED FAKE
                </div>
            ) : (
                <div className="flex gap-2 mt-1">
                    <button onClick={() => handleVote(true)} className="flex-1 bg-green-500 text-white text-xs py-2 rounded hover:bg-green-600 transition-colors">
                        Vote Real
                    </button>
                    <button onClick={() => handleVote(false)} className="flex-1 bg-red-500 text-white text-xs py-2 rounded hover:bg-red-600 transition-colors">
                        Vote Fake
                    </button>
                </div>
            )}
        </div>
    )
}
