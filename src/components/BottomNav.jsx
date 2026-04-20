import React from 'react';
import { LayoutDashboard, ArrowDownLeft, ArrowUpRight, FileText, Menu } from 'lucide-react';

const BottomNav = ({ activePage, onNavigate, onMenuToggle }) => {
    const navItems = [
        { id: 'dashboard', label: 'Dash', icon: LayoutDashboard },
        { id: 'advances-received', label: 'Receive', icon: ArrowDownLeft },
        { id: 'advances-distributed', label: 'Given', icon: ArrowUpRight },
        { id: 'claims', label: 'Claims', icon: FileText }
    ];

    return (
        <div style={{
            position: 'fixed',
            bottom: 0,
            left: 0,
            right: 0,
            height: '64px',
            backgroundColor: 'var(--bg-surface)',
            borderTop: '1px solid var(--glass-border)',
            display: 'flex',
            justifyContent: 'space-around',
            alignItems: 'center',
            paddingBottom: 'env(safe-area-inset-bottom)', // for iPhone notch
            zIndex: 1000,
            boxShadow: '0 -4px 12px rgba(0,0,0,0.05)'
        }}>
            {navItems.map(item => {
                const Icon = item.icon;
                const isActive = activePage === item.id;
                return (
                    <button
                        key={item.id}
                        onClick={() => onNavigate(item.id)}
                        style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            background: 'transparent',
                            border: 'none',
                            padding: '8px',
                            minWidth: '64px',
                            color: isActive ? 'var(--color-primary)' : 'var(--text-muted)',
                            transition: 'all 0.2s ease',
                            outline: 'none'
                        }}
                    >
                        <Icon size={22} style={{ marginBottom: '4px', filter: isActive ? 'drop-shadow(0 0 4px rgba(37,99,235,0.4))' : 'none' }} />
                        <span style={{ fontSize: '10px', fontWeight: isActive ? '600' : '500' }}>
                            {item.label}
                        </span>
                    </button>
                );
            })}
            
            <button
                onClick={onMenuToggle}
                style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: 'transparent',
                    border: 'none',
                    padding: '8px',
                    minWidth: '64px',
                    color: 'var(--text-muted)',
                    transition: 'all 0.2s ease',
                    outline: 'none'
                }}
            >
                <Menu size={22} style={{ marginBottom: '4px' }} />
                <span style={{ fontSize: '10px', fontWeight: '500' }}>More</span>
            </button>
        </div>
    );
};

export default BottomNav;
