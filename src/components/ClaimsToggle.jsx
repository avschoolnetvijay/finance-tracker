import React, { useState, useEffect } from 'react';
import { sheetsService, CLAIMS_SHEETS } from '../services/sheets';

const ClaimsToggle = () => {
    const [activeSheet, setActiveSheet] = useState(sheetsService.getActiveClaimsSheet());
    const isVijay = activeSheet === CLAIMS_SHEETS.VIJAY;

    useEffect(() => {
        const handleChange = () => setActiveSheet(sheetsService.getActiveClaimsSheet());
        window.addEventListener('claims_sheet_change', handleChange);
        return () => window.removeEventListener('claims_sheet_change', handleChange);
    }, []);

    const handleToggle = () => {
        const newSheet = isVijay ? CLAIMS_SHEETS.DEFAULT : CLAIMS_SHEETS.VIJAY;
        sheetsService.setClaimsSheet(newSheet);
        setActiveSheet(newSheet);
    };

    return (
        <div style={{
            padding: '12px',
            backgroundColor: 'rgba(255,255,255,0.05)',
            borderRadius: 'var(--radius-sm)',
            marginBottom: '8px'
        }}>
            <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px'
            }}>
                <span style={{
                    fontSize: '11px',
                    color: 'rgba(255,255,255,0.5)',
                    fontWeight: '500',
                    letterSpacing: '0.5px',
                    textTransform: 'uppercase'
                }}>
                    Claims Source
                </span>
                {/* Toggle switch */}
                <button
                    onClick={handleToggle}
                    style={{
                        position: 'relative',
                        width: '40px',
                        height: '22px',
                        borderRadius: '11px',
                        backgroundColor: isVijay ? '#6c5ce7' : 'rgba(255,255,255,0.2)',
                        border: 'none',
                        cursor: 'pointer',
                        transition: 'background-color 0.3s ease',
                        padding: 0,
                        flexShrink: 0
                    }}
                    title={`Switch to ${isVijay ? 'Claims' : 'Claims_Vijay'}`}
                >
                    <div style={{
                        position: 'absolute',
                        top: '2px',
                        left: isVijay ? '20px' : '2px',
                        width: '18px',
                        height: '18px',
                        borderRadius: '50%',
                        backgroundColor: '#fff',
                        transition: 'left 0.3s ease',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.3)'
                    }} />
                </button>
            </div>
            <div style={{
                marginTop: '6px',
                fontSize: '12px',
                fontWeight: '600',
                color: isVijay ? '#a29bfe' : 'rgba(255,255,255,0.7)',
                transition: 'color 0.3s ease'
            }}>
                {isVijay ? '📋 Claims_Vijay' : '📄 Claims'}
            </div>
        </div>
    );
};

export default ClaimsToggle;
