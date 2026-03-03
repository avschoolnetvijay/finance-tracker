import React from 'react';

export const Button = ({ children, onClick, variant = 'primary', icon: Icon, style = {} }) => {
    const baseStyle = {
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        padding: '10px 20px',
        borderRadius: 'var(--radius-sm)',
        fontWeight: '500',
        fontSize: '14px',
        border: 'none',
        cursor: 'pointer',
        transition: 'all 0.2s ease',
        ...style
    };

    const variants = {
        primary: {
            backgroundColor: 'var(--color-primary)',
            color: '#fff',
            boxShadow: 'var(--shadow-sm)'
        },
        secondary: {
            backgroundColor: 'rgba(0,0,0,0.05)',
            color: 'var(--text-main)',
        },
        danger: {
            backgroundColor: 'var(--color-danger)',
            color: '#fff'
        }
    };

    return (
        <button style={{ ...baseStyle, ...variants[variant] }} onClick={onClick}>
            {Icon && <Icon size={18} />}
            {children}
        </button>
    );
};
