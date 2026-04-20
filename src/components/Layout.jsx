import React, { useState, useEffect } from 'react';
import Sidebar from './Sidebar';
import Header from './Header';
import BottomNav from './BottomNav';

const Layout = ({ children, activePage, onNavigate }) => {
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);

    useEffect(() => {
        const handleResize = () => {
            const mobile = window.innerWidth <= 768;
            setIsMobile(mobile);
            if (!mobile) setIsMobileMenuOpen(false); // Close menu when switching to desktop
        };
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    const handleNavigate = (page) => {
        onNavigate(page);
        if (isMobile) setIsMobileMenuOpen(false); // Close drawer on navigation
    };

    return (
        <div style={{ display: 'flex', minHeight: '100vh', backgroundColor: 'var(--bg-body)' }}>
            {/* Overlay for mobile sidebar */}
            {isMobile && (
                <div
                    className={`sidebar-overlay ${isMobileMenuOpen ? 'active' : ''}`}
                    onClick={() => setIsMobileMenuOpen(false)}
                    style={{ pointerEvents: isMobileMenuOpen ? 'auto' : 'none' }}
                />
            )}

            <Sidebar
                activePage={activePage}
                onNavigate={handleNavigate}
                isMobile={isMobile}
                isOpen={isMobileMenuOpen}
            />

            <div
                className={isMobile ? 'main-content-mobile' : ''}
                style={{
                    marginLeft: isMobile ? 0 : 'var(--sidebar-width)',
                    width: '100%',
                    display: 'flex',
                    flexDirection: 'column'
                }}
            >
                <Header
                    title={activePage.replace('-', ' ').replace(/\b\w/g, l => l.toUpperCase())}
                    isMobile={isMobile}
                    onMenuToggle={() => setIsMobileMenuOpen(prev => !prev)}
                />

                <main
                    className={isMobile ? 'main-area-mobile' : ''}
                    style={{ 
                        padding: isMobile ? '16px' : '32px', 
                        paddingBottom: isMobile ? 'calc(80px + env(safe-area-inset-bottom))' : '32px', 
                        flex: 1, 
                        overflowY: 'auto' 
                    }}
                >
                    <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
                        {children}
                    </div>
                </main>
            </div>
            
            {isMobile && (
                <BottomNav 
                    activePage={activePage} 
                    onNavigate={handleNavigate} 
                    onMenuToggle={() => setIsMobileMenuOpen(true)} 
                />
            )}
        </div>
    );
};

export default Layout;
