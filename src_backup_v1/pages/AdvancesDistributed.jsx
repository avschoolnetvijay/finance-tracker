import React, { useState, useEffect } from 'react';
import { sheetsService } from '../services/sheets';
import { toDisplayDate } from '../utils/dateUtils';
import Table from '../components/ui/Table';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { Input, Select } from '../components/ui/Input';
import { Plus } from 'lucide-react';

const AdvancesDistributed = () => {
    const [data, setData] = useState([]);
    const [members, setMembers] = useState([]);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [loading, setLoading] = useState(false);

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
            await sheetsService.addAdvanceDistributed(finalData);
            setIsModalOpen(false);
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

    // Helper: Format Date - DEPRECATED for util
    // const formatDate = ...

    const columns = [
        { header: 'Date', accessor: 'date', render: (row) => toDisplayDate(row.date) },
        { header: 'Team Member', accessor: 'member', render: (row) => <span style={{ fontWeight: '500' }}>{row.member}</span> },
        { header: 'Amount', accessor: 'amount', render: (row) => `₹ ${row.amount}` },
        { header: 'Purpose', accessor: 'purpose' },
        { header: 'Mode', accessor: 'mode' }
    ];

    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                <div>
                    <h3 style={{ fontSize: '24px', fontWeight: '700' }}>Advances Distributed</h3>
                    <p style={{ color: 'var(--text-muted)' }}>Track funds given to team members</p>
                </div>
                <Button onClick={() => setIsModalOpen(true)} icon={Plus}>Distribute Advance</Button>
            </div>

            <Table data={data} columns={columns} filterField="member" placeholder="No distributions recorded yet." />

            <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Distribute Advance">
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
                        <Button onClick={handleSubmit}>{loading ? 'Saving...' : 'Save Record'}</Button>
                    </div>
                </div>
            </Modal>
        </div>
    );
};

export default AdvancesDistributed;
