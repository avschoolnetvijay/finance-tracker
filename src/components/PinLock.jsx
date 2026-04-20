import React, { useState, useEffect } from 'react';
import { Lock, Unlock, Shield } from 'lucide-react';
import { Button } from './ui/Button';

// Simple SHA-256 hash function for demo/client-side storage
async function hashPIN(pin) {
    const encoder = new TextEncoder();
    const data = encoder.encode(pin);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

const PinLock = ({ onUnlocked }) => {
    const [pin, setPin] = useState('');
    const [error, setError] = useState(false);
    const [mode, setMode] = useState('loading'); // 'loading', 'setup', 'verify'
    const [setupStep, setSetupStep] = useState(1); // 1: enter new, 2: confirm new
    const [firstPin, setFirstPin] = useState('');
    const [storedHash, setStoredHash] = useState(null);

    useEffect(() => {
        // Check if session is already verified (e.g. page refresh within same session)
        if (sessionStorage.getItem('pin_verified') === 'true') {
            onUnlocked();
            return;
        }

        const hash = localStorage.getItem('finance_pin_hash');
        if (hash) {
            setStoredHash(hash);
            setMode('verify');
        } else {
            setMode('setup');
        }
    }, [onUnlocked]);

    const handlePinChange = (e) => {
        const val = e.target.value.replace(/[^0-9]/g, '').slice(0, 4);
        setPin(val);
        setError(false);

        if (val.length === 4) {
            setTimeout(() => {
                processCompletePin(val);
            }, 100);
        }
    };

    const processCompletePin = async (fullPin) => {
        if (mode === 'setup') {
            if (setupStep === 1) {
                setFirstPin(fullPin);
                setPin('');
                setSetupStep(2);
            } else {
                if (fullPin === firstPin) {
                    // Success! Save hash
                    const hash = await hashPIN(fullPin);
                    localStorage.setItem('finance_pin_hash', hash);
                    sessionStorage.setItem('pin_verified', 'true');
                    onUnlocked();
                } else {
                    setError('PINs do not match. Try again.');
                    setPin('');
                    setSetupStep(1);
                    setFirstPin('');
                }
            }
        } else if (mode === 'verify') {
            const inputHash = await hashPIN(fullPin);
            if (inputHash === storedHash) {
                sessionStorage.setItem('pin_verified', 'true');
                onUnlocked();
            } else {
                setError('Incorrect PIN');
                setPin('');
            }
        }
    };

    if (mode === 'loading') return null;

    const title = mode === 'setup'
        ? (setupStep === 1 ? 'Create PIN' : 'Confirm PIN')
        : 'Enter PIN';
    
    const subtitle = mode === 'setup'
        ? (setupStep === 1 ? 'Set a 4-digit PIN to secure your portal.' : 'Re-enter your 4-digit PIN.')
        : 'Enter your 4-digit PIN to access the portal.';

    return (
        <div style={{
            position: 'fixed',
            top: 0, left: 0, right: 0, bottom: 0,
            backgroundColor: 'var(--bg-body)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '24px'
        }}>
            <div className="glass-card" style={{
                padding: '40px 32px',
                textAlign: 'center',
                maxWidth: '400px',
                width: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center'
            }}>
                <div style={{
                    width: '64px',
                    height: '64px',
                    borderRadius: '50%',
                    backgroundColor: 'hsla(var(--primary-hue), 90%, 56%, 0.1)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: '24px',
                    color: 'var(--color-primary)'
                }}>
                    {mode === 'setup' ? <Shield size={32} /> : <Lock size={32} />}
                </div>

                <h1 style={{ fontSize: '24px', fontWeight: '700', marginBottom: '8px' }}>{title}</h1>
                <p style={{ color: 'var(--text-muted)', fontSize: '14px', marginBottom: '32px' }}>{subtitle}</p>

                <div style={{ marginBottom: '32px' }}>
                    <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
                        {[0, 1, 2, 3].map((index) => (
                            <div
                                key={index}
                                style={{
                                    width: '16px',
                                    height: '16px',
                                    borderRadius: '50%',
                                    backgroundColor: pin.length > index ? 'var(--color-primary)' : 'rgba(0,0,0,0.1)',
                                    transition: 'background-color 0.2s',
                                    border: error && pin.length === 0 ? '1px solid var(--color-danger)' : 'none'
                                }}
                            />
                        ))}
                    </div>
                    {/* Hidden actual input */}
                    <input
                        type="tel"
                        autoFocus
                        value={pin}
                        onChange={handlePinChange}
                        style={{
                            opacity: 0,
                            position: 'absolute',
                            left: '-9999px'
                        }}
                    />
                </div>

                {error && (
                    <p style={{ color: 'var(--color-danger)', fontSize: '14px', marginBottom: '16px', animation: 'slideIn 0.2s' }}>
                        {error}
                    </p>
                )}

                {/* Visible numeric keypad for mobile */}
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, 1fr)',
                    gap: '16px',
                    width: '100%',
                    maxWidth: '240px'
                }}>
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
                        <button
                            key={num}
                            onClick={() => handlePinChange({ target: { value: pin + num } })}
                            style={{
                                padding: '16px',
                                fontSize: '20px',
                                fontWeight: '600',
                                borderRadius: 'var(--radius-sm)',
                                border: '1px solid var(--glass-border)',
                                background: 'var(--bg-surface)'
                            }}
                        >
                            {num}
                        </button>
                    ))}
                    <div /> {/* Empty space for alignment */}
                    <button
                        onClick={() => handlePinChange({ target: { value: pin + '0' } })}
                        style={{
                            padding: '16px',
                            fontSize: '20px',
                            fontWeight: '600',
                            borderRadius: 'var(--radius-sm)',
                            border: '1px solid var(--glass-border)',
                            background: 'var(--bg-surface)'
                        }}
                    >
                        0
                    </button>
                    <button
                        onClick={() => {
                            setPin(pin.slice(0, -1));
                            setError(false);
                        }}
                        style={{
                            padding: '16px',
                            fontSize: '16px',
                            fontWeight: '600',
                            borderRadius: 'var(--radius-sm)',
                            border: 'none',
                            background: 'transparent',
                            color: 'var(--text-muted)'
                        }}
                    >
                        DEL
                    </button>
                </div>

                {mode === 'verify' && (
                    <button
                        onClick={() => {
                            if (window.confirm("Forgot PIN? This will reset the portal and require a new PIN to be set. Continue?")) {
                                localStorage.removeItem('finance_pin_hash');
                                window.location.reload();
                            }
                        }}
                        style={{
                            marginTop: '24px',
                            background: 'none',
                            border: 'none',
                            color: 'var(--text-muted)',
                            fontSize: '12px',
                            textDecoration: 'underline'
                        }}
                    >
                        Forgot PIN?
                    </button>
                )}
            </div>
        </div>
    );
};

export default PinLock;
