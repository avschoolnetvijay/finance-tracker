import React, { useState } from 'react';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import AdvancesReceived from './pages/AdvancesReceived';
import AdvancesDistributed from './pages/AdvancesDistributed';
import Claims from './pages/Claims';
import Team from './pages/Team';
import Reports from './pages/Reports';
import PinLock from './components/PinLock';

// Placeholder components for other pages
const Placeholder = ({ title }) => <div className="glass-card" style={{ padding: '32px' }}><h2>{title} Page Construction</h2></div>;

function App() {
  const [activePage, setActivePage] = useState('dashboard');
  const [isLocked, setIsLocked] = useState(true);

  const renderContent = () => {
    switch (activePage) {
      case 'dashboard': return <Dashboard />;
      case 'advances-received': return <AdvancesReceived />;
      case 'advances-distributed': return <AdvancesDistributed />;
      case 'claims': return <Claims />;
      case 'team': return <Team />;
      case 'reports': return <Reports />;
      default: return <Dashboard />;
    }
  };

  return (
    <>
      {isLocked && <PinLock onUnlocked={() => setIsLocked(false)} />}
      {!isLocked && (
        <Layout activePage={activePage} onNavigate={setActivePage}>
          {renderContent()}
        </Layout>
      )}
    </>
  );
}

export default App;
