import React, { useState, useEffect } from 'react';
import { sheetsService } from '../services/sheets';
import { toDisplayDate } from '../utils/dateUtils';
import Table from '../components/ui/Table';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { Input } from '../components/ui/Input'; // Assuming Input export works like this
import { Plus, User, FileText, ArrowUpRight, ArrowDownLeft, Download } from 'lucide-react';
import * as XLSX from 'xlsx-js-style';

const Team = () => {
    const [members, setMembers] = useState([]);
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [isLedgerOpen, setIsLedgerOpen] = useState(false);
    const [selectedMember, setSelectedMember] = useState(null);
    const [ledgerData, setLedgerData] = useState([]);
    const [newMemberName, setNewMemberName] = useState('');
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        loadData();
        window.addEventListener('claims_sheet_change', loadData);
        return () => window.removeEventListener('claims_sheet_change', loadData);
    }, []);

    const formatCurrency = (val) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(val);

    const parseAmount = (val) => {
        if (val === undefined || val === null || val === '') return 0;
        const str = String(val).replace(/[^0-9.-]/g, '');
        const num = Number(str);
        return isNaN(num) ? 0 : num;
    };

    const loadData = async () => {
        const [membersRes, advancesRes, claimsRes] = await Promise.all([
            sheetsService.getTeamMembers(),
            sheetsService.getAdvancesDistributed(),
            sheetsService.getClaims()
        ]);

        // Calculate totals per member
        const memberStats = {};

        const normalizeName = (name) => (name || '').trim().toLowerCase();

        // Process Advances
        advancesRes.forEach(item => {
            const norm = normalizeName(item.member);
            if (!memberStats[norm]) memberStats[norm] = { given: 0, claims: 0 };
            memberStats[norm].given += parseAmount(item.amount);
        });

        // Process Claims
        claimsRes.forEach(item => {
            const norm = normalizeName(item.member);
            if (!memberStats[norm]) memberStats[norm] = { given: 0, claims: 0 };
            memberStats[norm].claims += parseAmount(item.amount);
        });

        // Defensive Deduplication & Merge Stats
        const unique = [];
        const seen = new Set();

        membersRes.forEach(m => {
            const normalized = normalizeName(m.name);
            if (!seen.has(normalized)) {
                seen.add(normalized);
                const stats = memberStats[normalized] || { given: 0, claims: 0 };
                unique.push({
                    ...m,
                    totalGiven: stats.given,
                    totalClaims: stats.claims,
                    balance: stats.given - stats.claims
                });
            }
        });
        setMembers(unique);
    };

    const handleAddMember = async () => {
        if (!newMemberName) return;
        setLoading(true);
        try {
            await sheetsService.addTeamMember(newMemberName);
            setIsAddModalOpen(false);
            setNewMemberName('');
            loadData();
        } catch (error) {
            alert(error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleViewLedger = async (member) => {
        setSelectedMember(member);
        setIsLedgerOpen(true);

        // Fetch transactions for this member
        const [advances, claims] = await Promise.all([
            sheetsService.getAdvancesDistributed(),
            sheetsService.getClaims()
        ]);

        const normalizeName = (name) => (name || '').trim().toLowerCase();
        const memberNameNorm = normalizeName(member.name);

        const memberAdvances = advances
            .filter(a => normalizeName(a.member) === memberNameNorm)
            .map(a => ({ ...a, type: 'advance', credit: 0, debit: parseAmount(a.amount) }));

        const memberClaims = claims
            .filter(c => normalizeName(c.member) === memberNameNorm)
            .map(c => ({ ...c, type: 'claim', credit: parseAmount(c.amount), debit: 0, details: c.details }));

        const allTxn = [...memberAdvances, ...memberClaims].sort((a, b) => new Date(b.date) - new Date(a.date));
        setLedgerData(allTxn);
    };

    const handleLedgerExport = () => {
        if (!ledgerData.length) return;

        const wb = XLSX.utils.book_new();
        const wsData = [
            [{ v: `LEDGER: ${selectedMember?.name?.toUpperCase()}`, s: { font: { bold: true, color: { rgb: "2563EB" }, sz: 14 } } }, null, null, null],
            [], // spacer row
            [
                { v: 'Total Advances Taken', s: { font: { bold: true } } },
                { v: totalDebit, t: 'n', s: { font: { bold: true, color: { rgb: "DC2626" } }, alignment: { horizontal: "right" } } },
                null, null
            ],
            [
                { v: 'Total Claims Submitted', s: { font: { bold: true } } },
                { v: totalCredit, t: 'n', s: { font: { bold: true, color: { rgb: "16A34A" } }, alignment: { horizontal: "right" } } },
                null, null
            ],
            [
                { v: 'Balance Pending', s: { font: { bold: true } } },
                { v: balance, t: 'n', s: { font: { bold: true }, alignment: { horizontal: "right" } } },
                null, null
            ],
            [], // spacer row
            [
                { v: 'Date', s: { font: { bold: true }, border: { bottom: { style: "thin" } } } },
                { v: 'Particulars', s: { font: { bold: true }, border: { bottom: { style: "thin" } } } },
                { v: 'Debit (Adv)', s: { font: { bold: true }, border: { bottom: { style: "thin" } }, alignment: { horizontal: "right" } } },
                { v: 'Credit (Claim)', s: { font: { bold: true }, border: { bottom: { style: "thin" } }, alignment: { horizontal: "right" } } }
            ]
        ];

        ledgerData.forEach(row => {
            const particulars = row.type === 'advance' ? `Advance: ${row.purpose || ''}` : row.details || 'Claim Submitted';
            wsData.push([
                { v: toDisplayDate(row.date) },
                { v: particulars },
                row.debit ? { v: row.debit, t: 'n', s: { font: { color: { rgb: "DC2626" } }, alignment: { horizontal: "right" }, numFmt: "#,##0" } } : null,
                row.credit ? { v: row.credit, t: 'n', s: { font: { color: { rgb: "16A34A" } }, alignment: { horizontal: "right" }, numFmt: "#,##0" } } : null
            ]);
        });

        const ws = XLSX.utils.aoa_to_sheet(wsData);
        ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 3 } }];
        ws['!cols'] = [{ wch: 15 }, { wch: 40 }, { wch: 15 }, { wch: 15 }];

        XLSX.utils.book_append_sheet(wb, ws, "Ledger View");
        XLSX.writeFile(wb, `Ledger_${selectedMember?.name}_Report.xlsx`);
    };

    const memberColumns = [
        { header: 'Name', accessor: 'name', render: (row) => <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}><User size={16} /> {row.name}</div> },
        { header: 'Total Advance Given', accessor: 'totalGiven', render: (row) => <span style={{ color: 'var(--color-primary)', fontWeight: '500' }}>{formatCurrency(row.totalGiven)}</span> },
        { header: 'Total Claim Received', accessor: 'totalClaims', render: (row) => <span style={{ color: 'var(--color-success)', fontWeight: '500' }}>{formatCurrency(row.totalClaims)}</span> },
        {
            header: 'Advance In Hand', accessor: 'balance', render: (row) => (
                <span style={{
                    fontWeight: '700',
                    color: row.balance > 0 ? 'var(--color-danger)' : 'var(--color-success)',
                    backgroundColor: row.balance > 0 ? 'rgba(239, 68, 68, 0.1)' : 'rgba(34, 197, 94, 0.1)',
                    padding: '4px 8px',
                    borderRadius: '4px'
                }}>
                    {formatCurrency(row.balance)}
                </span>
            )
        },
        {
            header: 'Actions', accessor: 'actions', render: (row) => (
                <Button variant="secondary" style={{ padding: '6px 12px', fontSize: '12px' }} onClick={() => handleViewLedger(row)}>
                    <FileText size={14} /> View Ledger
                </Button>
            )
        }
    ];

    const ledgerColumns = [
        { header: 'Date', accessor: 'date' },
        { header: 'Particulars', accessor: 'details', render: (row) => row.type === 'advance' ? `Advance: ${row.purpose}` : (row.details || `Claim Submitted`) },
        { header: 'Debit (Adv)', accessor: 'debit', render: (row) => row.debit ? <span style={{ color: 'var(--color-danger)' }}>₹{row.debit}</span> : '-' },
        { header: 'Credit (Claim)', accessor: 'credit', render: (row) => row.credit ? <span style={{ color: 'var(--color-success)' }}>₹{row.credit}</span> : '-' },
    ];

    // Calculate totals
    const totalDebit = ledgerData.reduce((sum, item) => sum + (item.debit || 0), 0);
    const totalCredit = ledgerData.reduce((sum, item) => sum + (item.credit || 0), 0);
    const balance = totalDebit - totalCredit;

    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                <div>
                    <h3 style={{ fontSize: '24px', fontWeight: '700' }}>Team Members</h3>
                    <p style={{ color: 'var(--text-muted)' }}>Manage team and view individual accounts</p>
                </div>
                <Button onClick={() => setIsAddModalOpen(true)} icon={Plus}>Add Member</Button>
            </div>

            <Table data={members} columns={memberColumns} uniqueKey="name" placeholder="No team members found." />

            {/* Add Member Modal */}
            <Modal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} title="Add Team Member">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <Input
                        label="Full Name"
                        value={newMemberName}
                        onChange={e => setNewMemberName(e.target.value)}
                        placeholder="e.g. John Doe"
                    />
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '16px' }}>
                        <Button variant="secondary" onClick={() => setIsAddModalOpen(false)}>Cancel</Button>
                        <Button onClick={handleAddMember}>{loading ? 'Saving...' : 'Add Member'}</Button>
                    </div>
                </div>
            </Modal>

            {/* Ledger Modal */}
            <Modal isOpen={isLedgerOpen} onClose={() => setIsLedgerOpen(false)} title={`Ledger: ${selectedMember?.name}`} maxWidth="900px">
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '16px' }}>
                    <Button onClick={handleLedgerExport} icon={Download} variant="primary" style={{ padding: '8px 16px', fontSize: '14px' }}>
                        Export Excel
                    </Button>
                </div>
                <div style={{ width: '100%', maxHeight: '85vh', overflowY: 'auto' }}>
                    <div style={{ display: 'flex', gap: '24px', marginBottom: '24px', padding: '16px', backgroundColor: 'rgba(0,0,0,0.02)', borderRadius: 'var(--radius-sm)' }}>
                        <div>
                            <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Total Advances Taken</p>
                            <h4 style={{ fontSize: '18px', color: 'var(--color-danger)' }}>₹ {totalDebit}</h4>
                        </div>
                        <div>
                            <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Total Claims Submitted</p>
                            <h4 style={{ fontSize: '18px', color: 'var(--color-success)' }}>₹ {totalCredit}</h4>
                        </div>
                        <div>
                            <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Balance Pending</p>
                            <h4 style={{ fontSize: '18px', fontWeight: 'bold' }}>₹ {balance}</h4>
                        </div>
                    </div>

                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px' }}>
                        <thead>
                            <tr style={{ borderBottom: '1px solid var(--glass-border)', textAlign: 'left', color: 'var(--text-muted)' }}>
                                <th style={{ padding: '8px' }}>Date</th>
                                <th style={{ padding: '8px' }}>Particulars</th>
                                <th style={{ padding: '8px' }}>Debit</th>
                                <th style={{ padding: '8px' }}>Credit</th>
                            </tr>
                        </thead>
                        <tbody>
                            {ledgerData.map((row, idx) => (
                                <tr key={idx} style={{ borderBottom: '1px solid rgba(0,0,0,0.05)' }}>
                                    <td style={{ padding: '12px 8px' }}>{toDisplayDate(row.date)}</td>
                                    <td style={{ padding: '12px 8px' }}>
                                        {row.type === 'advance' ?
                                            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><ArrowUpRight size={14} /> {row.purpose}</span> :
                                            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><FileText size={14} /> {row.details || 'Claim'}</span>
                                        }
                                    </td>
                                    <td style={{ padding: '12px 8px', color: 'var(--color-danger)' }}>{row.debit ? `₹${row.debit}` : ''}</td>
                                    <td style={{ padding: '12px 8px', color: 'var(--color-success)' }}>{row.credit ? `₹${row.credit}` : ''}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Modal>
        </div>
    );
};

export default Team;
