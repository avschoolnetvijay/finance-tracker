import React, { useState, useEffect } from 'react';
import { sheetsService } from '../services/sheets';
import { toDisplayDate } from '../utils/dateUtils';
import Table from '../components/ui/Table';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { Input, Select } from '../components/ui/Input';
import { Plus, Edit, Trash } from 'lucide-react';
import { toISODate } from '../utils/dateUtils';

const AdvancesDistributed = () => {
    const [data, setData] = useState([]);
    const [members, setMembers] = useState([]);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [itemToDelete, setItemToDelete] = useState(null);

    // Form State
    const [formData, setFormData] = useState({
        date: new Date().toISOString().split('T')[0],
        member: '',
        amount: '',
        purpose: '',
        mode: 'AC Pay',
        customMode: ''
    });

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        const [distData, memberData] = await Promise.all([
            sheetsService.getAdvancesDistributed(),
            sheetsService.getTeamMembers()
        ]);

        setData(distData.sort((a, b) => new Date(b.date) - new Date(a.date)));
        setMembers(memberData);
        if (memberData.length > 0 && !formData.member) {
            setFormData(prev => ({ ...prev, member: memberData[0].name }));
        }
    };

    const handleSubmit = async () => {
        if (!formData.amount || !formData.date || !formData.member) return;

        const finalData = {
            ...formData,
            mode: formData.mode === 'Other' ? formData.customMode : formData.mode
        };

        setLoading(true);
        try {
            if (editingId !== null) {
                await sheetsService.updateAdvanceDistributed(editingId, finalData);
            } else {
                await sheetsService.addAdvanceDistributed(finalData);
            }
            
            setIsModalOpen(false);
            setEditingId(null);
            setFormData({
                date: new Date().toISOString().split('T')[0],
                member: members[0]?.name || '',
                amount: '',
                purpose: '',
                mode: 'AC Pay',
                customMode: ''
            });
            loadData();
        } catch (error) {
            alert(error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleEdit = (row) => {
        const isCustomMode = !['AC Pay', 'PhonePe', 'Google Pay', 'Cred', 'Cash', 'Super Money'].includes(row.mode);
        
        setEditingId(row.id);
        setFormData({
            date: toISODate(new Date(row.date)),
            member: row.member,
            amount: row.amount,
            purpose: row.purpose,
            mode: isCustomMode ? 'Other' : row.mode,
            customMode: isCustomMode ? row.mode : ''
        });
        setIsModalOpen(true);
    };

    const handleDelete = (row) => {
        setItemToDelete(row);
    };

    const executeDelete = async () => {
        if (!itemToDelete) return;
        setLoading(true);
        try {
            await sheetsService.deleteAdvanceDistributed(itemToDelete.id);
            setItemToDelete(null);
            loadData();
        } catch (error) {
            alert(error.message);
        } finally {
            setLoading(false);
        }
    };

    const columns = [
        { header: 'Date', accessor: 'date', render: (row) => toDisplayDate(row.date) },
        { header: 'Team Member', accessor: 'member', render: (row) => <span style={{ fontWeight: '500' }}>{row.member}</span> },
        { header: 'Amount', accessor: 'amount', render: (row) => `₹ ${row.amount}` },
        { header: 'Purpose', accessor: 'purpose' },
        { header: 'Mode', accessor: 'mode' },
        {
            header: 'Action', accessor: 'id', render: (row) => (
                <div style={{ display: 'flex', gap: '8px' }}>
                    <Button
                        variant="ghost"
                        style={{ padding: '4px', height: '24px', color: 'var(--color-primary)' }}
                        onClick={() => handleEdit(row)}
                        title="Edit"
                    >
                        <Edit size={16} />
                    </Button>
                    <Button
                        variant="ghost"
                        style={{ padding: '4px', height: '24px', color: 'var(--color-danger)' }}
                        onClick={() => handleDelete(row)}
                        title="Delete"
                    >
                        <Trash size={16} />
                    </Button>
                </div>
            )
        }
    ];

    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                <div>
                    <h3 style={{ fontSize: '24px', fontWeight: '700' }}>Advances Distributed</h3>
                    <p style={{ color: 'var(--text-muted)' }}>Track funds given to team members</p>
                </div>
                <Button onClick={() => {
                    setEditingId(null);
                    setFormData({
                        date: new Date().toISOString().split('T')[0],
                        member: members[0]?.name || '',
                        amount: '',
                        purpose: '',
                        mode: 'AC Pay',
                        customMode: ''
                    });
                    setIsModalOpen(true);
                }} icon={Plus}>Distribute Advance</Button>
            </div>

            <Table data={data} columns={columns} filterField="member" placeholder="No distributions recorded yet." />

            <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingId ? "Edit Distributed Advance" : "Distribute Advance"}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <Input
                        label="Date Distributed"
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
                        label="Amount (₹)"
                        type="number"
                        value={formData.amount}
                        onChange={e => setFormData({ ...formData, amount: e.target.value })}
                        placeholder="e.g. 5000"
                    />
                    <Input
                        label="Purpose/Remark"
                        value={formData.purpose}
                        onChange={e => setFormData({ ...formData, purpose: e.target.value })}
                        placeholder="e.g. For Travel to Site A"
                    />

                    <Select
                        label="Payment Mode"
                        value={formData.mode}
                        onChange={e => setFormData({ ...formData, mode: e.target.value })}
                        options={[
                            { value: 'AC Pay', label: 'AC Pay' },
                            { value: 'PhonePe', label: 'PhonePe' },
                            { value: 'Google Pay', label: 'Google Pay' },
                            { value: 'Cred', label: 'Cred' },
                            { value: 'Cash', label: 'Cash' },
                            { value: 'Super Money', label: 'Super Money' },
                            { value: 'Other', label: 'Other (Type Mode)' }
                        ]}
                    />
                    {formData.mode === 'Other' && (
                        <Input
                            placeholder="Enter Payment Mode"
                            value={formData.customMode}
                            onChange={e => setFormData({ ...formData, customMode: e.target.value })}
                        />
                    )}

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '16px' }}>
                        <Button variant="secondary" onClick={() => setIsModalOpen(false)}>Cancel</Button>
                        <Button onClick={handleSubmit}>{loading ? 'Saving...' : (editingId ? 'Update Record' : 'Save Record')}</Button>
                    </div>
                </div>
            </Modal>

            {/* Confirm Delete Modal */}
            <Modal isOpen={!!itemToDelete} onClose={() => setItemToDelete(null)} title="Confirm Deletion">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <p style={{ color: 'var(--text-main)' }}>
                        Are you sure you want to delete this record? <br/>
                        <span style={{ fontWeight: '500' }}>Amount: ₹{itemToDelete?.amount} | Member: {itemToDelete?.member}</span>
                    </p>
                    <p style={{ fontSize: '12px', color: 'var(--color-danger)' }}>This action cannot be undone.</p>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
                        <Button variant="secondary" onClick={() => setItemToDelete(null)}>No</Button>
                        <Button 
                            onClick={executeDelete} 
                            style={{ backgroundColor: 'var(--color-danger)', color: 'white', border: 'none' }}
                        >
                            {loading ? 'Deleting...' : 'Yes, Delete'}
                        </Button>
                    </div>
                </div>
            </Modal>
        </div>
    );
};

export default AdvancesDistributed;
