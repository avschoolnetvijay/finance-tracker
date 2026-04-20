import React from 'react';
import { Bell } from 'lucide-react';
import AuthButton from './AuthButton';

const Header = ({ title, isMobile = false }) => {
    return (
        <header style={{
            height: 'var(--header-height)',
            position: 'sticky',
            top: 0,
            backgroundColor: 'var(--bg-body)',
            zIndex: 90,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: isMobile ? '0 16px' : '0 32px',
            borderBottom: '1px solid rgba(0,0,0,0.05)',
            backdropFilter: 'blur(8px)'
        }}>
            <h2 style={{ fontSize: isMobile ? '18px' : '20px', fontWeight: '600', color: 'var(--text-main)' }}>{title}</h2>

            <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? '12px' : '24px' }}>
                {!isMobile && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-muted)', fontSize: '14px' }}>
                        <span>{new Date().toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
                    </div>
                )}

                <AuthButton />

                <div style={{ position: 'relative' }}>
                    <Bell size={20} color="var(--text-muted)" />
                    <span style={{
                        position: 'absolute', top: -2, right: -2,
                        width: '8px', height: '8px',
                        backgroundColor: 'var(--color-danger)',
                        borderRadius: '50%'
                    }} />
                </div>
            </div>
        </header>
    );
};

export default Header;
