import React, { useState, useEffect } from 'react';
import { initGoogleClient, signIn, signOut, isSignedIn, getUserProfile } from '../services/googleAuth';
import { Button } from './ui/Button';
import { LogIn, LogOut } from 'lucide-react';

const AuthButton = ({ onAuthChange }) => {
    const [signedIn, setSignedIn] = useState(false);
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        initGoogleClient().then(() => {
            setLoading(false);
            // We can't auto-check login status easily with GIS without a fresh prompt or storage
            // So we start as logged out unless we have a token (which we don't on refresh)
        }).catch((error) => {
            console.error("Auth Init Failed:", error);
            setLoading(false);
        });
    }, []);

    const handleAuth = () => {
        if (signedIn) {
            signOut((status) => {
                setSignedIn(status);
                setUser(null);
                if (onAuthChange) onAuthChange(status);
            });
        } else {
            // Pass a callback to update UI on success
            signIn((status) => {
                setSignedIn(status);
                if (status) {
                    setUser(getUserProfile());
                } else {
                    setUser(null);
                }
                if (onAuthChange) onAuthChange(status);
            });
        }
    };

    if (loading) return <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Initializing Auth...</div>;

    return (
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            {signedIn && user && (
                <div style={{ textAlign: 'right', lineHeight: '1.2' }}>
                    <div style={{ fontSize: '13px', fontWeight: '600' }}>{user.getName()}</div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{user.getEmail()}</div>
                </div>
            )}
            <Button
                onClick={handleAuth}
                variant={signedIn ? 'secondary' : 'primary'}
                style={{ padding: '8px 16px' }}
            >
                {signedIn ? <><LogOut size={16} /> Sign Out</> : <><LogIn size={16} /> Login with Google</>}
            </Button>
        </div>
    );
};

export default AuthButton;
