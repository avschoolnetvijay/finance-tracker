import React, { useState, useEffect } from 'react';
import { sheetsService, CLAIMS_SHEETS } from '../services/sheets';
import { Modal } from './ui/Modal';
import { Lock } from 'lucide-react';

async function hashPIN(pin) {
    const encoder = new TextEncoder();
    const data = encoder.encode(pin);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

const ClaimsToggle = () => {
    const [activeSheet, setActiveSheet] = useState(sheetsService.getActiveClaimsSheet());
    const [showPinModal, setShowPinModal] = useState(false);
    const [pinInput, setPinInput] = useState('');
    const [pinError, setPinError] = useState('');
    const isVijay = activeSheet === CLAIMS_SHEETS.VIJAY;

    useEffect(() => {
        const handleChange = () => setActiveSheet(sheetsService.getActiveClaimsSheet());
        window.addEventListener('claims_sheet_change', handleChange);
        return () => window.removeEventListener('claims_sheet_change', handleChange);
    }, []);

    const handleToggleClick = () => {
        const hash = localStorage.getItem('finance_pin_hash');
        if (!hash) {
            performToggle();
        } else {
            setShowPinModal(true);
            setPinInput('');
            setPinError('');
        }
    };

    const performToggle = () => {
        const newSheet = isVijay ? CLAIMS_SHEETS.DEFAULT : CLAIMS_SHEETS.VIJAY;
        sheetsService.setClaimsSheet(newSheet);
        setActiveSheet(newSheet);
        setShowPinModal(false);
    };

    const handlePinChange = async (e) => {
        const val = e.target.value.replace(/[^0-9]/g, '').slice(0, 4);
        setPinInput(val);
        setPinError('');

        if (val.length === 4) {
            const inputHash = await hashPIN(val);
            const storedHash = localStorage.getItem('finance_pin_hash');
            if (inputHash === storedHash) {
                performToggle();
            } else {
                setPinError('Incorrect PIN');
                setPinInput('');
            }
        }
    };

    const handleKeypadClick = async (num) => {
        const newVal = (pinInput + num).slice(0, 4);
        setPinInput(newVal);
        setPinError('');
        
        if (newVal.length === 4) {
            const inputHash = await hashPIN(newVal);
            const storedHash = localStorage.getItem('finance_pin_hash');
            if (inputHash === storedHash) {
                performToggle();
            } else {
                setPinError('Incorrect PIN');
                setPinInput('');
            }
        }
    };

    const handleDeleteClick = () => {
        setPinInput(pinInput.slice(0, -1));
        setPinError('');
    };

    return (
        <>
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
                        onClick={handleToggleClick}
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

            <Modal isOpen={showPinModal} onClose={() => setShowPinModal(false)} title="Security PIN Required" maxWidth="360px">
                <div style={{ textAlign: 'center', padding: '10px 0 20px' }}>
                    <div style={{
                        width: '48px', height: '48px', borderRadius: '50%',
                        backgroundColor: 'hsla(var(--primary-hue), 90%, 56%, 0.1)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        margin: '0 auto 20px', color: 'var(--color-primary)'
                    }}>
                        <Lock size={24} />
                    </div>
                    <p style={{ color: 'var(--text-muted)', fontSize: '14px', marginBottom: '24px' }}>
                        Enter your 4-digit PIN to switch the Claims Source.
                    </p>

                    <div style={{ marginBottom: '24px' }}>
                        <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
                            {[0, 1, 2, 3].map((index) => (
                                <div
                                    key={index}
                                    style={{
                                        width: '16px', height: '16px', borderRadius: '50%',
                                        backgroundColor: pinInput.length > index ? 'var(--color-primary)' : 'rgba(0,0,0,0.1)',
                                        transition: 'background-color 0.2s',
                                        border: pinError && pinInput.length === 0 ? '1px solid var(--color-danger)' : 'none'
                                    }}
                                />
                            ))}
                        </div>
                        <input
                            type="tel"
                            autoFocus
                            value={pinInput}
                            onChange={handlePinChange}
                            style={{ opacity: 0, position: 'absolute', left: '-9999px' }}
                        />
                    </div>

                    {pinError && (
                        <p style={{ color: 'var(--color-danger)', fontSize: '14px', marginBottom: '16px' }}>
                            {pinError}
                        </p>
                    )}

                    <div style={{
                        display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px',
                        width: '100%', maxWidth: '240px', margin: '0 auto'
                    }}>
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
                            <button
                                key={num}
                                onClick={() => handleKeypadClick(num.toString())}
                                style={{
                                    padding: '12px', fontSize: '18px', fontWeight: '600',
                                    borderRadius: 'var(--radius-sm)', border: '1px solid var(--glass-border)',
                                    background: 'var(--bg-surface)'
                                }}
                            >
                                {num}
                            </button>
                        ))}
                        <div />
                        <button
                            onClick={() => handleKeypadClick('0')}
                            style={{
                                padding: '12px', fontSize: '18px', fontWeight: '600',
                                borderRadius: 'var(--radius-sm)', border: '1px solid var(--glass-border)',
                                background: 'var(--bg-surface)'
                            }}
                        >
                            0
                        </button>
                        <button
                            onClick={handleDeleteClick}
                            style={{
                                padding: '12px', fontSize: '14px', fontWeight: '600',
                                borderRadius: 'var(--radius-sm)', border: 'none',
                                background: 'transparent', color: 'var(--text-muted)'
                            }}
                        >
                            DEL
                        </button>
                    </div>
                </div>
            </Modal>
        </>
    );
};

export default ClaimsToggle;
