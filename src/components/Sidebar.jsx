import React, { useState } from 'react';
import { LayoutDashboard, ArrowDownLeft, ArrowUpRight, FileText, Users, PieChart, Lock, X, Save } from 'lucide-react';
import ClaimsToggle from './ClaimsToggle';
import { sheetsService } from '../services/sheets';

const Sidebar = ({ activePage, onNavigate, isMobile = false, isOpen = true }) => {
    const [isBackingUp, setIsBackingUp] = useState(false);

    const menuItems = [
        { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { id: 'advances-received', label: 'Advances Received', icon: ArrowDownLeft },
        { id: 'advances-distributed', label: 'Advances Distributed', icon: ArrowUpRight },
        { id: 'claims', label: 'Claims Management', icon: FileText },
        { id: 'team', label: 'Team Members', icon: Users },
        { id: 'reports', label: 'Reports', icon: PieChart },
    ];

    const handleLock = () => {
        // Clear session to force PIN re-entry
        sessionStorage.removeItem('pin_verified');
        window.location.reload();
    };

    const handleChangePin = () => {
        if (window.confirm('This will reset your PIN. You will be asked to set a new PIN. Continue?')) {
            localStorage.removeItem('finance_pin_hash');
            sessionStorage.removeItem('pin_verified');
            window.location.reload();
        }
    };

    const handleBackup = async () => {
        if (!window.confirm("Create a backup copy of the Google Sheet in your Drive?")) return;
        
        setIsBackingUp(true);
        try {
            await sheetsService.createBackup();
            alert("Backup created successfully in your Google Drive!");
        } catch (error) {
            alert(error.message || "Failed to create backup.");
        } finally {
            setIsBackingUp(false);
        }
    };

    return (
        <aside
            className={isMobile ? `sidebar-mobile ${isOpen ? 'open' : ''}` : ''}
            style={{
                width: isMobile ? '260px' : 'var(--sidebar-width)',
                height: '100vh',
                position: 'fixed',
                left: 0,
                top: 0,
                backgroundColor: 'var(--bg-sidebar)',
                color: 'var(--text-on-dark)',
                display: 'flex',
                flexDirection: 'column',
                padding: '24px',
                zIndex: 100,
                overflowY: 'auto'
            }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '40px', paddingLeft: '12px' }}>
                <h1 style={{ fontSize: '18px', fontWeight: '700', letterSpacing: '0.5px', lineHeight: '1.2' }}>
                    Vijay Advance <br/><span style={{ color: 'var(--color-primary)' }}>Statement</span>
                </h1>
                {isMobile && (
                    <button
                        onClick={() => onNavigate(activePage)} // Triggers close via Layout
                        style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.7)', padding: '4px' }}
                    >
                        <X size={20} />
                    </button>
                )}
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
                                transition: 'all 0.2s ease',
                                minHeight: '44px' // Touch-friendly
                            }}
                        >
                            <Icon size={18} />
                            {item.label}
                        </button>
                    );
                })}
            </nav>

            <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <ClaimsToggle />

                {/* Backup Action */}
                <button
                    onClick={handleBackup}
                    disabled={isBackingUp}
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px',
                        padding: '10px',
                        backgroundColor: 'rgba(34, 197, 94, 0.15)',
                        color: 'var(--color-success)',
                        border: '1px solid rgba(34, 197, 94, 0.3)',
                        borderRadius: 'var(--radius-sm)',
                        fontSize: '13px',
                        fontWeight: '600',
                        cursor: isBackingUp ? 'not-allowed' : 'pointer',
                        opacity: isBackingUp ? 0.7 : 1,
                        transition: 'all 0.2s',
                        minHeight: '40px',
                        marginTop: '4px'
                    }}
                >
                    <Save size={16} /> {isBackingUp ? 'Creating Backup...' : 'Create Backup Copy'}
                </button>

                {/* Lock & Change PIN */}
                <div style={{ display: 'flex', gap: '6px', marginTop: '4px' }}>
                    <button
                        onClick={handleLock}
                        style={{
                            flex: 1,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '6px',
                            padding: '10px',
                            backgroundColor: 'rgba(255,255,255,0.08)',
                            color: 'rgba(255,255,255,0.7)',
                            borderRadius: 'var(--radius-sm)',
                            fontSize: '12px',
                            fontWeight: '500',
                            minHeight: '40px'
                        }}
                        title="Lock Portal"
                    >
                        <Lock size={14} /> Lock
                    </button>
                    <button
                        onClick={handleChangePin}
                        style={{
                            flex: 1,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '6px',
                            padding: '10px',
                            backgroundColor: 'rgba(255,255,255,0.08)',
                            color: 'rgba(255,255,255,0.7)',
                            borderRadius: 'var(--radius-sm)',
                            fontSize: '12px',
                            fontWeight: '500',
                            minHeight: '40px'
                        }}
                        title="Change PIN"
                    >
                        Change PIN
                    </button>
                </div>

                <div style={{ padding: '16px', backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 'var(--radius-sm)' }}>
                    <p style={{ fontSize: '12px', color: 'rgba(255,255,255,0.5)' }}>Logged in as</p>
                    <p style={{ fontSize: '14px', fontWeight: '600' }}>Admin User</p>
                </div>
            </div>
        </aside>
    );
};

export default Sidebar;
