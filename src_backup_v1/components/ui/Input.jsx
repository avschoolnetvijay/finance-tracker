import React from 'react';

export const Input = ({ label, type = 'text', value, onChange, placeholder, required = false }) => {
    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '16px' }}>
            {label && <label style={{ fontSize: '13px', fontWeight: '500', color: 'var(--text-muted)' }}>{label}</label>}
            <input
                type={type}
                value={value}
                onChange={onChange}
                placeholder={placeholder}
                required={required}
                style={{
                    padding: '10px 14px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--glass-border)',
                    backgroundColor: 'rgba(255,255,255,0.5)',
                    fontSize: '14px',
                    outline: 'none',
                    width: '100%',
                    transition: 'border-color 0.2s'
                }}
                onFocus={(e) => e.target.style.borderColor = 'var(--color-primary)'}
                onBlur={(e) => e.target.style.borderColor = 'var(--glass-border)'}
            />
        </div>
    );
};

export const Select = ({ label, value, onChange, options }) => {
    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '16px' }}>
            {label && <label style={{ fontSize: '13px', fontWeight: '500', color: 'var(--text-muted)' }}>{label}</label>}
            <select
                value={value}
                onChange={onChange}
                style={{
                    padding: '10px 14px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--glass-border)',
                    backgroundColor: 'rgba(255,255,255,0.5)',
                    fontSize: '14px',
                    outline: 'none',
                    width: '100%',
                    appearance: 'none' // Custom arrow usually better but keeping simple
                }}
            >
                {options.map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
            </select>
        </div>
    );
};
