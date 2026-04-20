import React, { useState, useEffect } from 'react';
import { sheetsService } from '../services/sheets';
import { toDisplayDate, toISODate } from '../utils/dateUtils';
import Table from '../components/ui/Table';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { Input, Select } from '../components/ui/Input';
import { Plus, Upload, CheckCircle, Clock } from 'lucide-react';
import * as XLSX from 'xlsx';

const Claims = () => {
    const [data, setData] = useState([]);
    const [members, setMembers] = useState([]);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [selectedClaims, setSelectedClaims] = useState(new Set());
    const [isGlobalLoading, setIsGlobalLoading] = useState(false);
    const [itemToDelete, setItemToDelete] = useState(null);
    const [isBulkUploadModalOpen, setIsBulkUploadModalOpen] = useState(false);
    const [bulkUploadStatus, setBulkUploadStatus] = useState('');
    const [stagedUploadData, setStagedUploadData] = useState(null);
    const [selectedStagedIndices, setSelectedStagedIndices] = useState(new Set());
    const [isOtherProject, setIsOtherProject] = useState(false);

    // Form State
    const [formData, setFormData] = useState({
        date: new Date().toISOString().split('T')[0],
        member: '',
        amount: '',
        details: '', // New Field
        billUrl: '',
        submittedToPm: false,
        submittedDate: '',
        projectName: ''
    });

    // Project Names List
    const PROJECT_NAMES = ['AV-439', 'ICT-627+127', 'ICT-254', 'J-GURUJI', 'SC@288', 'SC@199', 'SC@130', 'CIL', 'OTHER'];

    useEffect(() => {
        loadData();
        window.addEventListener('claims_sheet_change', loadData);
        return () => window.removeEventListener('claims_sheet_change', loadData);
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
                submittedDate: '',
                projectName: ''
            });
            loadData();
        } catch (error) {
            alert(error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleFileUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const isExcel = file.name.endsWith('.xlsx') || file.name.endsWith('.xls');

        const reader = new FileReader();
        
        if (isExcel) {
            reader.onload = (event) => {
                try {
                    const buffer = event.target.result;
                    const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
                    // Grab the first sheet (which is our Main Template Sheet)
                    const ws = wb.Sheets[wb.SheetNames[0]];
                    // Use raw:true (default) so Excel dates come as JS Date objects we can format
                    const rows = XLSX.utils.sheet_to_json(ws, { header: 1 });
                    
                    if (rows.length <= 1) {
                        alert("File appears empty or missing data rows.");
                        e.target.value = null;
                        return;
                    }

                    // Helper to format any date value (Date object or string) to DD-MMM-YYYY
                    const formatDateCell = (val) => {
                        if (!val) return '';
                        if (val instanceof Date && !isNaN(val.getTime())) {
                            return toDisplayDate(val);
                        }
                        // If it's a string, try parsing it through toDisplayDate
                        const str = String(val).trim();
                        const formatted = toDisplayDate(str);
                        return formatted !== 'Invalid-Date' ? formatted : str;
                    };

                    const parsedClaims = [];
                    for (let i = 1; i < rows.length; i++) {
                        const cols = rows[i];
                        if (cols && cols.length > 0 && cols[2]) {
                            parsedClaims.push({
                                date: formatDateCell(cols[0]),
                                member: cols[1] ? String(cols[1]).trim() : '',
                                amount: cols[2] ? String(cols[2]).toString().replace(/[^0-9.]/g, '') : '',
                                details: cols[3] ? String(cols[3]).trim() : '',
                                billUrl: cols[4] ? String(cols[4]).trim() : '',
                                submittedToPm: cols[5] ? String(cols[5]).toLowerCase().includes('yes') : false,
                                submittedDate: formatDateCell(cols[6]),
                                projectName: cols[7] ? String(cols[7]).trim() : ''
                            });
                        }
                    }

                    if (parsedClaims.length === 0) {
                        alert("No valid claims found. Check date, member, and amount columns.");
                        e.target.value = null;
                        return;
                    }

                    setStagedUploadData(parsedClaims);
                    setSelectedStagedIndices(new Set(parsedClaims.map((_, i) => i)));
                    e.target.value = null;

                } catch (error) {
                    alert("Failed to parse Excel file: " + error.message);
                    e.target.value = null;
                }
            };
            reader.readAsArrayBuffer(file);
        } else {
            // Original CSV parsing fallback
            reader.onload = async (event) => {
                const csv = event.target.result;
                const rows = csv.split('\n').map(r => r.trim()).filter(r => r);
                if (rows.length <= 1) {
                    alert("File appears empty or missing data rows.");
                    e.target.value = null;
                    return;
                }

                const parsedClaims = [];
                for (let i = 1; i < rows.length; i++) {
                    const cols = rows[i].split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/).map(c => c.trim().replace(/^"|"$/g, ''));
                    if (cols.length >= 3 && cols[2]) {
                        parsedClaims.push({
                            date: cols[0] || '',
                            member: cols[1] || '',
                            amount: cols[2] || '',
                            details: cols[3] || '',
                            billUrl: cols[4] || '',
                            submittedToPm: (cols[5] || '').toLowerCase() === 'yes',
                            submittedDate: cols[6] || '',
                            projectName: cols[7] || ''
                        });
                    }
                }

                if (parsedClaims.length === 0) {
                    alert("No valid claims found. Check date, member, and amount columns.");
                    e.target.value = null;
                    return;
                }

                setStagedUploadData(parsedClaims);
                // Select all by default
                setSelectedStagedIndices(new Set(parsedClaims.map((_, i) => i)));
                e.target.value = null;
            };
            reader.readAsText(file);
        }
    };

    const confirmBulkUpload = async () => {
        const claimsToUpload = stagedUploadData.filter((_, i) => selectedStagedIndices.has(i));
        if (claimsToUpload.length === 0) return;
        
        setIsGlobalLoading(true);
        setBulkUploadStatus(`Uploading ${claimsToUpload.length} records...`);
        try {
            await sheetsService.addClaims(claimsToUpload);
            setIsBulkUploadModalOpen(false);
            setStagedUploadData(null);
            loadData();
            alert(`Successfully imported ${claimsToUpload.length} claims.`);
        } catch (error) {
            alert("Import failed: " + error.message);
        } finally {
            setIsGlobalLoading(false);
            setBulkUploadStatus('');
        }
    };

    const downloadTemplate = () => {
        // Prepare the Headers for the template
        const headers = [
            'Date (e.g. 14-Mar-2026)', 
            'Member Name', 
            'Amount', 
            'Details/Purpose', 
            'Bill URL', 
            'Submitted to PM (Yes/No)', 
            'Submitted Date (e.g. 15-Mar-2026)',
            'Project Name'
        ];

        // Format dynamic members as a comma-separated list to show users what is valid
        const memberNames = members.map(m => m.name);
        
        // Example Row
        const exampleRow = [
            '14-Apr-2026',
            memberNames[0] || 'John Doe',
            '500',
            'Travel to Site',
            '-',
            'No',
            '',
            'AV-439'
        ];

        // We create a workbook using sheetjs (xlsx package installed in package.json)
        const wb = XLSX.utils.book_new();

        // 1. Create Main Template Sheet
        const wsTemplate = XLSX.utils.aoa_to_sheet([headers, exampleRow]);
        // Set column widths for better UX
        wsTemplate['!cols'] = [{wch: 18}, {wch: 20}, {wch: 15}, {wch: 35}, {wch: 25}, {wch: 25}, {wch: 18}, {wch: 20}];
        XLSX.utils.book_append_sheet(wb, wsTemplate, "Bulk Claims Template");

        // 2. Create Reference Sheet for "Allowed Values"
        const projectNames = ['AV-439', 'ICT-627+127', 'ICT-254', 'J-GURUJI', 'SC@288', 'SC@199', 'SC@130', 'CIL', 'OTHER'];
        const maxRefRows = Math.max(memberNames.length, projectNames.length, 2);
        const referenceData = [
            ['Valid Team Members', 'Valid Yes/No Options', 'Valid Project Names'],
        ];
        for (let i = 0; i < maxRefRows; i++) {
            referenceData.push([
                memberNames[i] || '',
                i === 0 ? 'Yes' : (i === 1 ? 'No' : ''),
                projectNames[i] || ''
            ]);
        }
        const wsReference = XLSX.utils.aoa_to_sheet(referenceData);
        wsReference['!cols'] = [{wch: 30}, {wch: 20}, {wch: 25}];
        XLSX.utils.book_append_sheet(wb, wsReference, "Allowed Values (DO NOT EDIT)");

        // Trigger Download
        XLSX.writeFile(wb, "Claims_Bulk_Upload_Template.xlsx");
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

    const handleDelete = (claim) => {
        setItemToDelete(claim);
    };

    const executeDelete = async () => {
        if (!itemToDelete) return;
        setLoading(true);
        try {
            await sheetsService.deleteClaim(itemToDelete.id);
            setItemToDelete(null);
            loadData();
        } catch (error) {
            alert(error.message);
        } finally {
            setLoading(false);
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
        { header: 'Project', accessor: 'projectName', render: (row) => row.projectName || '-' },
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
                    <Button 
                        onClick={() => setIsBulkUploadModalOpen(true)} 
                        variant="secondary" 
                        icon={Upload}
                    >
                        Bulk Upload
                    </Button>
                    <Button onClick={() => setIsModalOpen(true)} icon={Plus}>New Claim</Button>
                </div>
            </div>

            {(isGlobalLoading || bulkUploadStatus) && <div style={{ textAlign: 'center', padding: '10px', color: 'var(--color-primary)' }}>{bulkUploadStatus || 'Processing updates...'}</div>}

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
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        <label style={{ fontSize: '13px', fontWeight: '500', color: 'var(--text-muted)' }}>Project Name</label>
                        <select
                            value={isOtherProject ? 'OTHER' : formData.projectName}
                            onChange={e => {
                                const val = e.target.value;
                                if (val === 'OTHER') {
                                    setIsOtherProject(true);
                                    setFormData({ ...formData, projectName: '' });
                                } else {
                                    setIsOtherProject(false);
                                    setFormData({ ...formData, projectName: val });
                                }
                            }}
                            style={{ padding: '10px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--glass-border)', fontSize: '14px', backgroundColor: 'rgba(255,255,255,0.5)' }}
                        >
                            <option value="">Select Project...</option>
                            {PROJECT_NAMES.map(p => (
                                <option key={p} value={p}>{p}</option>
                            ))}
                        </select>
                        {isOtherProject && (
                            <Input
                                placeholder="Enter project name..."
                                value={formData.projectName}
                                onChange={e => setFormData({ ...formData, projectName: e.target.value })}
                            />
                        )}
                    </div>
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

            {/* Bulk Upload Modal */}
            <Modal isOpen={isBulkUploadModalOpen} onClose={() => {
                setIsBulkUploadModalOpen(false);
                setStagedUploadData(null);
            }} title="Bulk Upload Claims" maxWidth="900px">
                {!stagedUploadData ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                        <p style={{ color: 'var(--text-main)', fontSize: '14px' }}>
                            You can upload multiple claims at once using a CSV or Excel file.<br/><br/>
                            <b>Step 1:</b> Download the template. It's an Excel spreadsheet containing dynamic guidance on team member names.<br/>
                            <b>Step 2:</b> Fill out the Template using exactly the names from the 'Allowed Values' tab. Don't remove the header row.<br/>
                            <b>Step 3:</b> Save the file as a CSV and upload it below. (Or paste commas separated values)
                        </p>

                        <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
                            <Button variant="outline" onClick={downloadTemplate} style={{ color: 'var(--color-primary)', borderColor: 'var(--color-primary)' }}>
                                Download Excel Template
                            </Button>
                        </div>

                        <div style={{
                            border: '2px dashed var(--glass-border)', borderRadius: 'var(--radius-sm)',
                            padding: '30px', textAlign: 'center', backgroundColor: 'rgba(255,255,255,0.2)',
                            position: 'relative'
                        }}>
                            <Upload size={24} style={{ margin: '0 auto 12px auto', display: 'block', color: 'var(--text-muted)' }} />
                            <span style={{ fontSize: '14px', color: 'var(--text-muted)', fontWeight: '500' }}>Click here to select CSV file to Upload</span>
                            <input 
                                type="file" 
                                accept=".csv, .xlsx, .xls" 
                                onChange={handleFileUpload} 
                                disabled={isGlobalLoading}
                                style={{ 
                                    position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', 
                                    opacity: 0, cursor: 'pointer' 
                                }} 
                            />
                        </div>
                    </div>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <h4 style={{ margin: 0, color: 'var(--text-main)' }}>Preview & Select Records</h4>
                            <span style={{ fontSize: '13px', color: 'var(--color-primary)', fontWeight: '500' }}>
                                {selectedStagedIndices.size} of {stagedUploadData.length} selected
                            </span>
                        </div>
                        
                        <div style={{ maxHeight: '350px', overflowY: 'auto', overflowX: 'auto', border: '1px solid var(--glass-border)', borderRadius: 'var(--radius-sm)' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                                <thead style={{ position: 'sticky', top: 0, backgroundColor: 'var(--bg-surface)', zIndex: 1, borderBottom: '1px solid var(--glass-border)' }}>
                                    <tr>
                                        <th style={{ padding: '8px', textAlign: 'center' }}>
                                            <input 
                                                type="checkbox" 
                                                checked={selectedStagedIndices.size === stagedUploadData.length && stagedUploadData.length > 0}
                                                onChange={(e) => {
                                                    if (e.target.checked) {
                                                        setSelectedStagedIndices(new Set(stagedUploadData.map((_, i) => i)));
                                                    } else {
                                                        setSelectedStagedIndices(new Set());
                                                    }
                                                }}
                                                style={{ cursor: 'pointer' }}
                                            />
                                        </th>
                                        <th style={{ padding: '8px', textAlign: 'left' }}>Date</th>
                                        <th style={{ padding: '8px', textAlign: 'left' }}>Member</th>
                                        <th style={{ padding: '8px', textAlign: 'left' }}>Project</th>
                                        <th style={{ padding: '8px', textAlign: 'right' }}>Amount (₹)</th>
                                        <th style={{ padding: '8px', textAlign: 'left' }}>Details</th>
                                        <th style={{ padding: '8px', textAlign: 'left' }}>Bill URL</th>
                                        <th style={{ padding: '8px', textAlign: 'center' }}>Submitted</th>
                                        <th style={{ padding: '8px', textAlign: 'left' }}>Submitted Date</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {stagedUploadData.map((row, idx) => (
                                        <tr key={idx} style={{ borderBottom: '1px solid var(--glass-border)', backgroundColor: selectedStagedIndices.has(idx) ? 'rgba(37, 99, 235, 0.05)' : 'transparent' }}>
                                            <td style={{ padding: '8px', textAlign: 'center' }}>
                                                <input 
                                                    type="checkbox" 
                                                    checked={selectedStagedIndices.has(idx)}
                                                    onChange={(e) => {
                                                        const newSet = new Set(selectedStagedIndices);
                                                        if (e.target.checked) newSet.add(idx);
                                                        else newSet.delete(idx);
                                                        setSelectedStagedIndices(newSet);
                                                    }}
                                                    style={{ cursor: 'pointer' }}
                                                />
                                            </td>
                                            <td style={{ padding: '8px', whiteSpace: 'nowrap' }}>{row.date}</td>
                                            <td style={{ padding: '8px' }}>{row.member}</td>
                                            <td style={{ padding: '8px' }}>{row.projectName || '-'}</td>
                                            <td style={{ padding: '8px', textAlign: 'right' }}>{row.amount}</td>
                                            <td style={{ padding: '8px', maxWidth: '120px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{row.details}</td>
                                            <td style={{ padding: '8px', maxWidth: '80px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{row.billUrl || '-'}</td>
                                            <td style={{ padding: '8px', textAlign: 'center', color: row.submittedToPm ? 'var(--color-success)' : 'var(--text-muted)' }}>{row.submittedToPm ? 'Yes' : 'No'}</td>
                                            <td style={{ padding: '8px', whiteSpace: 'nowrap' }}>{row.submittedDate || '-'}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
                            <Button variant="secondary" onClick={() => setStagedUploadData(null)}>Cancel</Button>
                            <Button 
                                onClick={confirmBulkUpload} 
                                disabled={selectedStagedIndices.size === 0 || isGlobalLoading}
                                style={{ backgroundColor: 'var(--color-primary)' }}
                            >
                                {isGlobalLoading ? 'Uploading...' : `Upload ${selectedStagedIndices.size} Claims`}
                            </Button>
                        </div>
                    </div>
                )}
            </Modal>

            {/* Confirm Delete Modal */}
            <Modal isOpen={!!itemToDelete} onClose={() => setItemToDelete(null)} title="Confirm Deletion">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <p style={{ color: 'var(--text-main)' }}>
                        Are you sure you want to delete this claim? <br/>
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

export default Claims;
