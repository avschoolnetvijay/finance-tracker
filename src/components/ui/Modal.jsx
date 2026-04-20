import React from 'react';
import { X } from 'lucide-react';

export const Modal = ({ isOpen, onClose, title, children, maxWidth = '500px' }) => {
    if (!isOpen) return null;

    const isMobile = window.innerWidth <= 768;

    return (
        <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0,0,0,0.4)',
            backdropFilter: 'blur(4px)',
            zIndex: 1000,
            display: 'flex',
            alignItems: isMobile ? 'flex-end' : 'center',
            justifyContent: 'center'
        }} onClick={onClose}>
            <div
                className="glass-card"
                style={{
                    width: '100%',
                    maxWidth: isMobile ? '100%' : maxWidth,
                    backgroundColor: 'var(--bg-surface)',
                    padding: isMobile ? '20px 16px' : '24px',
                    animation: 'slideIn 0.2s ease-out',
                    maxHeight: isMobile ? '85vh' : '90vh',
                    overflowY: 'auto',
                    borderRadius: isMobile ? '16px 16px 0 0' : 'var(--radius-md)'
                }}
                onClick={e => e.stopPropagation()}
            >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                    <h3 style={{ fontSize: isMobile ? '16px' : '18px', fontWeight: '600' }}>{title}</h3>
                    <button onClick={onClose} style={{ background: 'none', padding: '8px', minWidth: '36px', minHeight: '36px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <X size={20} color="var(--text-muted)" />
                    </button>
                </div>
                {children}
            </div>
        </div>
    );
};
