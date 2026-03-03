import React from 'react';
import Sidebar from './Sidebar';
import Header from './Header';

const Layout = ({ children, activePage, onNavigate }) => {
    return (
        <div style={{ display: 'flex', minHeight: '100vh', backgroundColor: 'var(--bg-body)' }}>
            <Sidebar activePage={activePage} onNavigate={onNavigate} />

            <div style={{ marginLeft: 'var(--sidebar-width)', width: '100%', display: 'flex', flexDirection: 'column' }}>
                <Header title={activePage.replace('-', ' ').replace(/\b\w/g, l => l.toUpperCase())} />

                <main style={{ padding: '32px', flex: 1, overflowY: 'auto' }}>
                    <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
                        {children}
                    </div>
                </main>
            </div>
        </div>
    );
};

export default Layout;
