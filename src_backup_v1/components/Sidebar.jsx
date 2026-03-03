import React from 'react';
import { LayoutDashboard, ArrowDownLeft, ArrowUpRight, FileText, Users, PieChart } from 'lucide-react';

const Sidebar = ({ activePage, onNavigate }) => {
    const menuItems = [
        { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { id: 'advances-received', label: 'Advances Received', icon: ArrowDownLeft },
        { id: 'advances-distributed', label: 'Advances Distributed', icon: ArrowUpRight },
        { id: 'claims', label: 'Claims Management', icon: FileText },
        { id: 'team', label: 'Team Members', icon: Users },
        { id: 'reports', label: 'Reports', icon: PieChart },
    ];

    return (
        <aside style={{
            width: 'var(--sidebar-width)',
            height: '100vh',
            position: 'fixed',
            left: 0,
            top: 0,
            backgroundColor: 'var(--bg-sidebar)',
            color: 'var(--text-on-dark)',
            display: 'flex',
            flexDirection: 'column',
            padding: '24px',
            zIndex: 100
        }}>
            <div style={{ marginBottom: '40px', paddingLeft: '12px' }}>
                <h1 style={{ fontSize: '20px', fontWeight: '700', letterSpacing: '0.5px' }}>
                    Finance<span style={{ color: 'var(--color-primary)' }}>Tracker</span>
                </h1>
            </div>

            <nav style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {menuItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = activePage === item.id;
                    return (
                        <button
                            key={item.id}
                            onClick={() => onNavigate(item.id)}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '12px',
                                padding: '12px 16px',
                                backgroundColor: isActive ? 'var(--color-primary)' : 'transparent',
                                color: isActive ? '#fff' : 'rgba(255,255,255,0.7)',
                                borderRadius: 'var(--radius-sm)',
                                fontSize: '14px',
                                fontWeight: '500',
                                justifyContent: 'flex-start',
                                transition: 'all 0.2s ease'
                            }}
                        >
                            <Icon size={18} />
                            {item.label}
                        </button>
                    );
                })}
            </nav>

            <div style={{ marginTop: 'auto', padding: '16px', backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 'var(--radius-sm)' }}>
                <p style={{ fontSize: '12px', color: 'rgba(255,255,255,0.5)' }}>Logged in as</p>
                <p style={{ fontSize: '14px', fontWeight: '600' }}>Admin User</p>
            </div>
        </aside>
    );
};

export default Sidebar;
