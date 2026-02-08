import React from 'react';
import { WagmiProvider } from 'wagmi';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { config } from './config';
import { ConnectWallet } from './components/ConnectWallet';
import { ServiceList } from './components/ServiceList';
import { ReputationCheck } from './components/ReputationCheck';
import { MalpracticeForm } from './components/MalpracticeForm';
import { StakingPanel } from './components/StakingPanel';
import { CreditPanel } from './components/CreditPanel';
import { ScienceLab } from './components/ScienceLab';
import { IdentityBridge } from './components/IdentityBridge';
import { MediaNode } from './components/MediaNode';
import { ArbitrationPanel } from './components/ArbitrationPanel';
import { GovernancePanel } from './components/GovernancePanel';
import { useAccount } from 'wagmi';

const queryClient = new QueryClient();

function Dashboard() {
    const { address } = useAccount();

    return (
          /* Main Content */
          <main className="max-w-6xl mx-auto px-4 py-8">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              
              {/* Column 1: Registry */}
              <div className="space-y-6">
                <ServiceList />
                <StakingPanel address={address} />
                <CreditPanel />
              </div>

              {/* Column 2: Reputation */}
              <div className="space-y-6">
                <ReputationCheck />
                <IdentityBridge />
                <MediaNode />
                <ScienceLab />
              </div>

              {/* Column 3: Actions */}
              <div className="space-y-6">
                <MalpracticeForm />
                <ArbitrationPanel />
                <GovernancePanel />
                
                <div className="bg-blue-50 p-6 rounded-xl text-sm text-blue-800">
                  <h3 className="font-bold mb-2">Protocol Stats</h3>
                  <p>Network: Localhost</p>
                  <p className="mt-2 text-xs opacity-75">
                    This interface connects directly to the Veritas Core smart contracts. Ensure your wallet is connected to the local node.
                  </p>
                </div>
              </div>

            </div>
          </main>
    );
}

function App() {
  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <div className="min-h-screen bg-gray-50 text-gray-900 font-sans">
          
          {/* Header */}
          <header className="bg-white border-b sticky top-0 z-10">
            <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-black rounded-lg flex items-center justify-center text-white font-bold">V</div>
                <h1 className="font-bold text-xl tracking-tight">Veritas Core</h1>
              </div>
              <ConnectWallet />
            </div>
          </header>

          <Dashboard />

        </div>
      </QueryClientProvider>
    </WagmiProvider>
  );
}

export default App;
