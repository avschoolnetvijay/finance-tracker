import React, { useState, useEffect } from 'react';
import { sheetsService } from '../services/sheets';
import { toDisplayDate, toISODate } from '../utils/dateUtils';
import Table from '../components/ui/Table';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { Input, Select } from '../components/ui/Input';
import { Plus, Upload, CheckCircle, Clock } from 'lucide-react';

const Claims = () => {
    const [data, setData] = useState([]);
    const [members, setMembers] = useState([]);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [selectedClaims, setSelectedClaims] = useState(new Set());
    const [isGlobalLoading, setIsGlobalLoading] = useState(false);

    // Form State
    const [formData, setFormData] = useState({
        date: new Date().toISOString().split('T')[0],
        member: '',
        amount: '',
        details: '', // New Field
        billUrl: '',
        submittedToPm: false,
        submittedDate: ''
    });

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        const [claimsData, memberData] = await Promise.all([
            sheetsService.getClaims(),
            sheetsService.getTeamMembers()
        ]);

        setData(claimsData.sort((a, b) => new Date(b.date) - new Date(a.date)));
        setMembers(memberData);
        if (memberData.length > 0 && !formData.member) {
            setFormData(prev => ({ ...prev, member: memberData[0].name }));
        }
        setSelectedClaims(new Set()); // Reset selection on reload
    };

    const handleSubmit = async () => {
        if (!formData.amount || !formData.date || !formData.member) return;

        setLoading(true);
        try {
            await sheetsService.addClaim(formData);
            setIsModalOpen(false);
            setFormData({
                date: new Date().toISOString().split('T')[0],
                member: members[0]?.name || '',
                amount: '',
                details: '',
                billUrl: '',
                submittedToPm: false,
                submittedDate: ''
            });
            loadData();
        } catch (error) {
            alert(error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleMarkAsSubmitted = async (claim) => {
        // Prompt for Date
        const defaultDate = new Date().toISOString().split('T')[0];
        const submittedDate = window.prompt("Enter Settlement Date (YYYY-MM-DD):", defaultDate);

        if (!submittedDate) return; // Cancelled

        // Confirmation
        if (!window.confirm(`Mark claim for ₹${claim.amount} as Settled on ${submittedDate}?`)) return;

        try {
            await sheetsService.updateClaimStatus(claim.id, submittedDate);
            // Refresh
            loadData();
        } catch (error) {
            alert(error.message);
        }
    };

    const handleBulkSettle = async () => {
        if (selectedClaims.size === 0) return;

        const defaultDate = new Date().toISOString().split('T')[0];
        const submittedDate = window.prompt(`Enter Settlement Date for ${selectedClaims.size} claims (YYYY-MM-DD):`, defaultDate);

        if (!submittedDate) return;

        if (!window.confirm(`Mark ${selectedClaims.size} claims as Settled on ${submittedDate}?`)) return;

        setIsGlobalLoading(true);
        try {
            // Process all selected updates
            const updatePromises = Array.from(selectedClaims).map(id =>
                sheetsService.updateClaimStatus(id, submittedDate)
            );

            await Promise.all(updatePromises);
            setSelectedClaims(new Set());
            await loadData();
        } catch (error) {
            alert("Error updating some claims: " + error.message);
        } finally {
            setIsGlobalLoading(false);
        }
    };

    const toggleSelection = (id) => {
        const newSet = new Set(selectedClaims);
        if (newSet.has(id)) newSet.delete(id);
        else newSet.add(id);
        setSelectedClaims(newSet);
    };

    const toggleSelectAll = () => {
        // Only select pending claims
        const pendingClaims = data.filter(c => !c.submittedToPm);
        if (selectedClaims.size === pendingClaims.length && pendingClaims.length > 0) {
            setSelectedClaims(new Set());
        } else {
            setSelectedClaims(new Set(pendingClaims.map(c => c.id)));
        }
    };

    const handleDelete = async (claim) => {
        if (!window.confirm(`Are you sure you want to DELETE this claim for ₹${claim.amount}? This cannot be undone.`)) return;

        try {
            await sheetsService.deleteClaim(claim.id);
            loadData();
        } catch (error) {
            alert(error.message);
        }
    };

    const columns = [
        {
            header: (
                <input
                    type="checkbox"
                    checked={data.length > 0 && data.filter(c => !c.submittedToPm).length > 0 && selectedClaims.size === data.filter(c => !c.submittedToPm).length}
                    onChange={toggleSelectAll}
                    style={{ cursor: 'pointer', width: '16px', height: '16px', accentColor: 'var(--color-primary)' }}
                />
            ),
            accessor: 'id',
            render: (row) => !row.submittedToPm ? (
                <input
                    type="checkbox"
                    checked={selectedClaims.has(row.id)}
                    onChange={() => toggleSelection(row.id)}
                    style={{ cursor: 'pointer', width: '16px', height: '16px', accentColor: 'var(--color-primary)' }}
                />
            ) : null
        },
        { header: 'Date', accessor: 'date', render: (row) => toDisplayDate(row.date) },
        { header: 'Member', accessor: 'member' },
        { header: 'Amount', accessor: 'amount', render: (row) => `₹ ${row.amount}` },
        { header: 'Details', accessor: 'details' },
        { header: 'Bill', accessor: 'billUrl', render: (row) => row.billUrl ? <a href={row.billUrl} style={{ color: 'var(--color-primary)' }}>View</a> : '-' },
        {
            header: 'Status', accessor: 'submittedToPm', render: (row) => (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                    {row.submittedToPm ?
                        <span style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--color-success)', fontSize: '13px' }}>
                            <CheckCircle size={14} /> Settled ({toDisplayDate(row.submittedDate)})
                        </span>
                        :
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--color-warning)', fontSize: '13px' }}>
                                <Clock size={14} /> Pending
                            </span>
                            <Button
                                variant="primary"
                                style={{ padding: '4px 8px', fontSize: '11px', height: '24px' }}
                                onClick={() => handleMarkAsSubmitted(row)}
                            >
                                Settle
                            </Button>
                        </div>
                    }
                    <Button
                        variant="ghost"
                        style={{ padding: '4px', height: '24px', color: 'var(--color-danger)' }}
                        onClick={() => handleDelete(row)}
                        title="Delete Claim"
                    >
                        &times;
                    </Button>
                </div>
            )
        }
    ];

    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                <div>
                    <h3 style={{ fontSize: '24px', fontWeight: '700' }}>Claims Management</h3>
                    <p style={{ color: 'var(--text-muted)' }}>Process and settle reimbursement claims</p>
                </div>
                <div style={{ display: 'flex', gap: '12px' }}>
                    {selectedClaims.size > 0 && (
                        <Button
                            onClick={handleBulkSettle}
                            style={{ backgroundColor: 'var(--color-success)', color: 'white' }}
                            icon={CheckCircle}
                        >
                            Settle Selected ({selectedClaims.size})
                        </Button>
                    )}
                    <Button onClick={() => setIsModalOpen(true)} icon={Plus}>New Claim</Button>
                </div>
            </div>

            {isGlobalLoading && <div style={{ textAlign: 'center', padding: '10px', color: 'var(--color-primary)' }}>Processing updates...</div>}

            <Table data={data} columns={columns} filterField="member" placeholder="No claims record found." />

            <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Record New Claim">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <Input
                        label="Claim Date"
                        type="date"
                        value={formData.date}
                        onChange={e => setFormData({ ...formData, date: e.target.value })}
                    />
                    <Select
                        label="Team Member"
                        value={formData.member}
                        onChange={e => setFormData({ ...formData, member: e.target.value })}
                        options={members.map(m => ({ value: m.name, label: m.name }))}
                    />
                    <Input
                        label="Claim Amount (₹)"
                        type="number"
                        value={formData.amount}
                        onChange={e => setFormData({ ...formData, amount: e.target.value })}
                    />
                    <Input
                        label="Claim Details"
                        placeholder="e.g. Travel to Site, Lunch, etc."
                        value={formData.details}
                        onChange={e => setFormData({ ...formData, details: e.target.value })}
                    />

                    {/* File Upload Mock */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '16px' }}>
                        <label style={{ fontSize: '13px', fontWeight: '500', color: 'var(--text-muted)' }}>Bill / Receipt</label>
                        <div style={{
                            border: '1px dashed var(--glass-border)', borderRadius: 'var(--radius-sm)',
                            padding: '20px', textAlign: 'center', cursor: 'pointer', backgroundColor: 'rgba(255,255,255,0.2)'
                        }}>
                            <Upload size={20} style={{ margin: '0 auto 8px auto', display: 'block', color: 'var(--text-muted)' }} />
                            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Click to upload (Mock)</span>
                        </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px', backgroundColor: 'rgba(0,0,0,0.02)', borderRadius: 'var(--radius-sm)' }}>
                        <input
                            type="checkbox"
                            checked={formData.submittedToPm}
                            onChange={e => {
                                const checked = e.target.checked;
                                setFormData({
                                    ...formData,
                                    submittedToPm: checked,
                                    submittedDate: checked ? new Date().toISOString().split('T')[0] : ''
                                });
                            }}
                            style={{ width: '16px', height: '16px', accentColor: 'var(--color-primary)' }}
                        />
                        <span style={{ fontSize: '14px', fontWeight: '500' }}>Submitted to Project Manager?</span>
                    </div>

                    {formData.submittedToPm && (
                        <Input
                            label="Submission Date"
                            type="date"
                            value={formData.submittedDate}
                            onChange={e => setFormData({ ...formData, submittedDate: e.target.value })}
                        />
                    )}

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '16px' }}>
                        <Button variant="secondary" onClick={() => setIsModalOpen(false)}>Cancel</Button>
                        <Button onClick={handleSubmit}>{loading ? 'Saving...' : 'Save Claim'}</Button>
                    </div>
                </div>
            </Modal>
        </div>
    );
};

export default Claims;
