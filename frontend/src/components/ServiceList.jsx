import React, { useState } from 'react';
import { useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import ServiceRegistryABI from '../abis/ServiceRegistry.json';
import { CONTRACTS } from '../config';

export function ServiceList() {
  const [checkAddress, setCheckAddress] = useState('');
  
  // Read if specific address is a service
  const { data: isService, refetch } = useReadContract({
    address: CONTRACTS.ServiceRegistry,
    abi: ServiceRegistryABI.abi,
    functionName: 'isActiveService',
    args: [checkAddress],
    query: {
      enabled: !!checkAddress && checkAddress.startsWith('0x') && checkAddress.length === 42
    }
  });

  // Read service name
  const { data: serviceName } = useReadContract({
    address: CONTRACTS.ServiceRegistry,
    abi: ServiceRegistryABI.abi,
    functionName: 'serviceNames',
    args: [checkAddress],
    query: {
      enabled: !!checkAddress && checkAddress.startsWith('0x') && checkAddress.length === 42
    }
  });

  // Register Service (Governance only - mock test)
  const { data: hash, isPending, writeContract } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const handleRegister = (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const addr = formData.get('address');
    const name = formData.get('name');
    
    writeContract({
      address: CONTRACTS.ServiceRegistry,
      abi: ServiceRegistryABI.abi,
      functionName: 'registerService',
      args: [addr, name],
    });
  };

  return (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
      <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
        🛠 Service Registry
      </h2>

      {/* Check Service */}
      <div className="mb-6 p-4 bg-gray-50 rounded-lg">
        <h3 className="text-sm font-semibold text-gray-500 mb-2 uppercase tracking-wider">Check Status</h3>
        <div className="flex gap-2">
          <input 
            type="text" 
            placeholder="0x..." 
            className="flex-1 border p-2 rounded text-sm"
            value={checkAddress}
            onChange={(e) => setCheckAddress(e.target.value)}
          />
        </div>
        {checkAddress && (
          <div className="mt-2 text-sm">
            Status: <span className={isService ? "text-green-600 font-bold" : "text-red-500"}>
              {isService ? "Active Service" : "Not Registered"}
            </span>
            {isService && serviceName && <div className="text-gray-600">Name: {serviceName}</div>}
          </div>
        )}
      </div>

      {/* Register Form */}
      <div className="border-t pt-4">
        <h3 className="text-sm font-semibold text-gray-500 mb-2 uppercase tracking-wider">Register New (Governance)</h3>
        <form onSubmit={handleRegister} className="flex flex-col gap-3">
          <input name="address" placeholder="Service Address" className="border p-2 rounded text-sm" required />
          <input name="name" placeholder="Service Name" className="border p-2 rounded text-sm" required />
          <button 
            type="submit" 
            disabled={isPending || isConfirming}
            className="bg-black text-white py-2 rounded text-sm hover:bg-gray-800 disabled:opacity-50"
          >
            {isPending ? 'Confirming...' : isConfirming ? 'Processing...' : 'Register Service'}
          </button>
          {isSuccess && <div className="text-green-600 text-xs">Registration Successful!</div>}
        </form>
      </div>
    </div>
  );
}
