import React, { useState, useEffect } from 'react';
import { sheetsService } from '../services/sheets';
import { toDisplayDate } from '../utils/dateUtils';
import Table from '../components/ui/Table';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { Input, Select } from '../components/ui/Input';
import { Plus, Edit, Trash } from 'lucide-react';
import { toISODate } from '../utils/dateUtils';

const AdvancesReceived = () => {
    const [data, setData] = useState([]);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [itemToDelete, setItemToDelete] = useState(null);

    // Form State
    const [formData, setFormData] = useState({
        date: new Date().toISOString().split('T')[0],
        amount: '',
        mode: 'AC Pay',
        customMode: '',
        source: 'Arijit Sir',
        customSource: ''
    });

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        const res = await sheetsService.getAdvancesReceived();
        // Sort by date desc
        setData(res.sort((a, b) => new Date(b.date) - new Date(a.date)));
    };

    const handleSubmit = async () => {
        if (!formData.amount || !formData.date) return;

        setLoading(true);
        try {
            // Prepare final data
            const finalData = {
                date: formData.date,
                amount: formData.amount,
                mode: formData.mode === 'Other' ? formData.customMode : formData.mode,
                source: formData.source === 'Other' ? formData.customSource : formData.source
            };

            if (editingId !== null) {
                await sheetsService.updateAdvanceReceived(editingId, finalData);
            } else {
                await sheetsService.addAdvanceReceived(finalData);
            }

            setIsModalOpen(false);
            setEditingId(null); // Reset
            setFormData({
                date: new Date().toISOString().split('T')[0],
                amount: '',
                mode: 'AC Pay',
                customMode: '',
                source: 'Arijit Sir',
                customSource: ''
            });
            loadData();
        } catch (error) {
            alert(error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleEdit = (row) => {
        const isCustomMode = !['AC Pay', 'PhonePe', 'Cash', 'Super Money'].includes(row.mode);
        const isCustomSource = !['Arijit Sir'].includes(row.source);

        setEditingId(row.id);
        setFormData({
            date: toISODate(new Date(row.date)),
            amount: row.amount,
            mode: isCustomMode ? 'Other' : row.mode,
            customMode: isCustomMode ? row.mode : '',
            source: isCustomSource ? 'Other' : row.source,
            customSource: isCustomSource ? row.source : ''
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
            await sheetsService.deleteAdvanceReceived(itemToDelete.id);
            setItemToDelete(null);
            loadData();
        } catch (error) {
            alert(error.message);
        } finally {
            setLoading(false);
        }
    };

    // Helper: Format Date
    // Using utility now

    const columns = [
        { header: 'Date', accessor: 'date', render: (row) => toDisplayDate(row.date) },
        { header: 'Received From', accessor: 'source' }, // New Column
        { header: 'Amount', accessor: 'amount', render: (row) => `₹ ${row.amount}` },
        {
            header: 'Payment Mode', accessor: 'mode', render: (row) => (
                <span style={{
                    padding: '4px 12px', borderRadius: '12px', fontSize: '12px',
                    backgroundColor: 'hsla(var(--primary-hue), 90%, 56%, 0.1)',
                    color: 'var(--color-primary)'
                }}>
                    {row.mode}
                </span>
            )
        },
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
                    <h3 style={{ fontSize: '24px', fontWeight: '700' }}>Advances Received</h3>
                    <p style={{ color: 'var(--text-muted)' }}>Manage funds received from Project Manager</p>
                </div>
                <Button onClick={() => {
                    setEditingId(null);
                    setFormData({
                        date: new Date().toISOString().split('T')[0],
                        amount: '',
                        mode: 'AC Pay',
                        customMode: '',
                        source: 'Arijit Sir',
                        customSource: ''
                    });
                    setIsModalOpen(true);
                }} icon={Plus}>Add New Advance</Button>
            </div>

            <Table data={data} columns={columns} filterField="source" placeholder="No advances recorded yet." />

            <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingId ? "Edit Advance" : "Record New Advance"}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <Input
                        label="Date Received"
                        type="date"
                        value={formData.date}
                        onChange={e => setFormData({ ...formData, date: e.target.value })}
                    />

                    {/* Received From Field */}
                    <Select
                        label="Received From"
                        value={formData.source}
                        onChange={e => setFormData({ ...formData, source: e.target.value })}
                        options={[
                            { value: 'Arijit Sir', label: 'Arijit Sir' },
                            { value: 'Other', label: 'Other (Type Name)' }
                        ]}
                    />
                    {formData.source === 'Other' && (
                        <Input
                            placeholder="Enter Name"
                            value={formData.customSource}
                            onChange={e => setFormData({ ...formData, customSource: e.target.value })}
                        />
                    )}

                    <Input
                        label="Amount (₹)"
                        type="number"
                        value={formData.amount}
                        onChange={e => setFormData({ ...formData, amount: e.target.value })}
                        placeholder="e.g. 50000"
                    />

                    {/* Payment Mode Field */}
                    <Select
                        label="Payment Mode"
                        value={formData.mode}
                        onChange={e => setFormData({ ...formData, mode: e.target.value })}
                        options={[
                            { value: 'AC Pay', label: 'AC Pay' },
                            { value: 'PhonePe', label: 'PhonePe' },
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
                        <span style={{ fontWeight: '500' }}>Amount: ₹{itemToDelete?.amount} | From: {itemToDelete?.source}</span>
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

export default AdvancesReceived;
