import React, { useState, useEffect } from 'react';
import { sheetsService } from '../services/sheets';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import Table from '../components/ui/Table';
import { Download, Printer, FileSpreadsheet, ArrowRight } from 'lucide-react';
import XLSX from 'xlsx-js-style';

const Reports = () => {
    const [loading, setLoading] = useState(true);
    const [allData, setAllData] = useState({ received: [], distributed: [], claims: [], members: [] });

    const parseAmount = (val) => {
        if (val === undefined || val === null || val === '') return 0;
        const str = String(val).replace(/[^0-9.-]/g, '');
        const num = Number(str);
        return isNaN(num) ? 0 : num;
    };

    // Date Filter State
    const [dateRange, setDateRange] = useState({ start: '', end: '' });
    const [appliedDateRange, setAppliedDateRange] = useState({ start: '', end: '' });
    const [selectedMember, setSelectedMember] = useState('');

    // Modal State

    // Modal State
    const [activeModal, setActiveModal] = useState(null); // 'received', 'distributed', 'settled'
    const [modalConfig, setModalConfig] = useState({ title: '', data: [], columns: [] });

    useEffect(() => {
        loadData();
        window.addEventListener('claims_sheet_change', loadData);
        return () => window.removeEventListener('claims_sheet_change', loadData);
    }, []);

    const loadData = async () => {
        setLoading(true);
        const [received, distributed, claims, members] = await Promise.all([
            sheetsService.getAdvancesReceived(),
            sheetsService.getAdvancesDistributed(),
            sheetsService.getClaims(),
            sheetsService.getTeamMembers()
        ]);

        setAllData({ received, distributed, claims, members });
        setLoading(false);
    };

    // Helper: Format Date
    const formatDate = (dateStr) => {
        if (!dateStr) return '';
        const [y, m, d] = dateStr.split('-');
        const date = new Date(Number(y), Number(m) - 1, Number(d));
        return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ /g, '-');
    };

    const handleExport = (type) => {
        let exportData = [];
        let fileName = 'Report';
        let headers = [];

        // Prepare Data
        if (type === 'received') {
            fileName = 'Advances_Received';
            headers = ['Date', 'Received From', 'Amount', 'Mode'];
            exportData = filteredReceived.map(item => ({
                Date: formatDate(item.date),
                'Received From': item.source,
                Amount: `₹ ${item.amount}`,
                Mode: item.mode
            }));
        } else if (type === 'distributed') {
            fileName = 'Advances_Distributed';
            headers = ['Date', 'Member', 'Amount', 'Purpose'];
            exportData = filteredDistributed.map(item => ({
                Date: formatDate(item.date),
                Member: item.member,
                Amount: `₹ ${item.amount}`,
                Purpose: item.purpose
            }));
        } else if (type === 'claims') {
            const fileName = 'Claims_Register';
            const totalAmount = filteredClaims.reduce((sum, item) => sum + parseAmount(item.amount), 0);
            
            const aoaData = [];
            aoaData.push(['CLAIM SUMMARY', '', '', '', '', '', '']);
            const claimsHeaders = ['Date', 'Details', 'Member', 'Project', 'Amount', 'Status', 'Claim Settlement Date'];
            aoaData.push(claimsHeaders);
            
            filteredClaims.forEach(item => {
                aoaData.push([
                    formatDate(item.date),
                    item.details || '',
                    item.member || '',
                    item.projectName || '-',
                    parseAmount(item.amount),
                    item.submittedToPm ? 'Settled' : 'Pending',
                    item.submittedToPm ? formatDate(item.date) : ''
                ]);
            });
            
            aoaData.push(['', '', '', 'Total', totalAmount, '', '']);
            
            const ws = XLSX.utils.aoa_to_sheet(aoaData);
            ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 6 } }];
            
            const range = XLSX.utils.decode_range(ws['!ref']);
            for (let R = range.s.r; R <= range.e.r; ++R) {
                for (let C = range.s.c; C <= range.e.c; ++C) {
                    const address = XLSX.utils.encode_cell({ r: R, c: C });
                    if (!ws[address]) continue;
                    
                    const style = {
                        font: { name: "Calibri", sz: 11, color: { rgb: "000000" } },
                        border: {
                            top: { style: "thin", color: { rgb: "000000" } },
                            bottom: { style: "thin", color: { rgb: "000000" } },
                            left: { style: "thin", color: { rgb: "000000" } },
                            right: { style: "thin", color: { rgb: "000000" } }
                        },
                        alignment: { vertical: "center", wrapText: true }
                    };
                    
                    if (R === 0) {
                        style.font = { name: "Calibri", sz: 16, bold: true };
                        style.alignment.horizontal = "center";
                        style.border = {}; // Remove borders for Title
                    }
                    else if (R === 1) {
                        style.fill = { fgColor: { rgb: "4F81BD" } };
                        style.font = { name: "Calibri", sz: 12, bold: true, color: { rgb: "FFFFFF" } };
                        style.alignment.horizontal = "center";
                    }
                    else {
                        if (ws[address].t === 'n' && C === 4) {
                            style.numFmt = '"₹"#,##0';
                            style.alignment.horizontal = "right";
                        }
                        if (R === range.e.r) {
                            if (C === 3 || C === 4) style.font.bold = true;
                            if (C === 3) style.alignment.horizontal = "right";
                            if (C !== 3 && C !== 4) style.border = {}; // No border for empty total row cells
                        }
                    }
                    ws[address].s = style;
                }
            }
            
            ws['!cols'] = [
                { wch: 15 }, { wch: 50 }, { wch: 15 }, { wch: 15 }, 
                { wch: 12 }, { wch: 10 }, { wch: 22 }
            ];
            
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, "Report");
            XLSX.writeFile(wb, `${fileName}.xlsx`);
            return;
        }

        // Create Worksheet
        const ws = XLSX.utils.json_to_sheet(exportData);

        // Apply Styles
        if (ws['!ref']) {
            const range = XLSX.utils.decode_range(ws['!ref']);
            for (let C = range.s.c; C <= range.e.c; ++C) {
                const address = XLSX.utils.encode_col(C) + "1"; // Header Row
                if (!ws[address]) continue;
                ws[address].s = {
                    font: {
                        name: "Arial",
                        sz: 12,
                        bold: true,
                        color: { rgb: "FFFFFF" }
                    },
                    fill: {
                        fgColor: { rgb: "2563EB" } // Primary Blue
                    },
                    alignment: {
                        horizontal: "center",
                        vertical: "center"
                    },
                    border: {
                        top: { style: "thin", color: { rgb: "000000" } },
                        bottom: { style: "thin", color: { rgb: "000000" } },
                        left: { style: "thin", color: { rgb: "000000" } },
                        right: { style: "thin", color: { rgb: "000000" } }
                    }
                };
            }
        }

        // Auto-width columns
        const wscols = headers.map(h => ({ wch: h.length + 10 }));
        ws['!cols'] = wscols;

        // Create Workbook
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Report");

        // Download
        XLSX.writeFile(wb, `${fileName}.xlsx`);
    };



    const filterByDate = (data) => {
        if (!appliedDateRange.start && !appliedDateRange.end) return data;
        const start = appliedDateRange.start ? new Date(appliedDateRange.start) : new Date('2000-01-01');
        const end = appliedDateRange.end ? new Date(appliedDateRange.end) : new Date('2100-01-01');

        return data.filter(item => {
            const itemDate = new Date(item.date);
            return itemDate >= start && itemDate <= end;
        });
    };

    const filteredReceived = filterByDate(allData.received);
    const filteredDistributed = filterByDate(allData.distributed);
    const filteredClaims = filterByDate(allData.claims);

    const metrics = {
        totalReceived: filteredReceived.reduce((sum, item) => sum + parseAmount(item.amount), 0),
        totalDistributed: filteredDistributed.reduce((sum, item) => sum + parseAmount(item.amount), 0),
        totalClaims: filteredClaims.reduce((sum, item) => sum + parseAmount(item.amount), 0),
        claimsSubmitted: filteredClaims.filter(c => c.submittedToPm).reduce((sum, item) => sum + parseAmount(item.amount), 0),
    };
    metrics.inHand = metrics.totalReceived - metrics.totalDistributed;

    const handleMasterExport = () => {
        const wb = XLSX.utils.book_new();

        // 0. Balance Sheet (New)
        const balanceData = [];
        // Header Row
        balanceData.push(['Total Received', '', '', '', 'Claims Settled', '', '', '']); // Gap between tables
        balanceData.push(['Date', 'Name/Source', 'Amount', '', 'Date', 'Member', 'Details', 'Amount']);

        const filteredReceived = filterByDate(allData.received);
        const filteredClaims = filterByDate(allData.claims.filter(c => c.submittedToPm));

        const maxLength = Math.max(filteredReceived.length, filteredClaims.length);
        let totalRec = 0;
        let totalClaim = 0;

        for (let i = 0; i < maxLength; i++) {
            const r = filteredReceived[i] || {};
            const c = filteredClaims[i] || {};

            const rAmount = r.amount ? parseAmount(r.amount) : null;
            const cAmount = c.amount ? parseAmount(c.amount) : null;

            if (rAmount) totalRec += rAmount;
            if (cAmount) totalClaim += cAmount;

            balanceData.push([
                r.date ? formatDate(r.date) : '',
                r.source || '',
                rAmount,
                '', // Spacer
                c.date ? formatDate(c.date) : '',
                c.member || '',
                c.details || '',
                cAmount
            ]);
        }

        // Total Row
        balanceData.push(['Total', '', totalRec, '', 'Total', '', '', totalClaim]);

        const wsBalance = XLSX.utils.aoa_to_sheet(balanceData);
        styleSheet(wsBalance, 'balance_sheet');
        wsBalance['!cols'] = [{ wch: 12 }, { wch: 20 }, { wch: 12 }, { wch: 5 }, { wch: 12 }, { wch: 15 }, { wch: 20 }, { wch: 12 }]; // Manual overwrite for balance sheet
        XLSX.utils.book_append_sheet(wb, wsBalance, "Balance Sheet");


        // 1. Advances Received Sheet
        const receivedData = filterByDate(allData.received).map(item => ({
            Date: formatDate(item.date),
            'Received From': item.source,
            Amount: parseAmount(item.amount),
            Mode: item.mode
        }));
        const wsReceived = XLSX.utils.json_to_sheet(receivedData);
        styleSheet(wsReceived);
        XLSX.utils.book_append_sheet(wb, wsReceived, "Advances Received");

        // 2. Advances Distributed Sheet
        const distributedData = filterByDate(allData.distributed).map(item => ({
            Date: formatDate(item.date),
            Member: item.member,
            Amount: parseAmount(item.amount),
            Purpose: item.purpose
        }));
        const wsDistributed = XLSX.utils.json_to_sheet(distributedData);
        styleSheet(wsDistributed);
        XLSX.utils.book_append_sheet(wb, wsDistributed, "Advances Distributed");

        // 3. Claims Register Sheet
        const claimsData = filterByDate(allData.claims).map(item => ({
            Date: formatDate(item.date),
            Member: item.member,
            Project: item.projectName || '-',
            Amount: parseAmount(item.amount),
            Details: item.details,
            Status: item.submittedToPm ? 'Settled' : 'Pending'
        }));
        const wsClaims = XLSX.utils.json_to_sheet(claimsData);
        styleSheet(wsClaims);
        XLSX.utils.book_append_sheet(wb, wsClaims, "Claims Register");

        // 4. Team Summary Sheet
        const teamSummary = allData.members.map(m => {
            const matchName = String(m.name || '').trim().toLowerCase();
            const taken = filterByDate(allData.distributed).filter(d => String(d.member || '').trim().toLowerCase() === matchName).reduce((sum, d) => sum + parseAmount(d.amount), 0);
            const settled = filterByDate(allData.claims).filter(c => String(c.member || '').trim().toLowerCase() === matchName && c.submittedToPm).reduce((sum, c) => sum + parseAmount(c.amount), 0);
            const balance = taken - settled;
            return {
                Name: m.name,
                'Total Advances Taken': taken,
                'Total Claims Settled': settled,
                'Balance (Advance In Hand)': balance
            };
        });
        const wsTeam = XLSX.utils.json_to_sheet(teamSummary);
        styleSheet(wsTeam);
        XLSX.utils.book_append_sheet(wb, wsTeam, "Team Summary");

        // Download
        XLSX.writeFile(wb, "Master_Financial_Data.xlsx");
    };

    const handleTeamExport = () => {
        if (!selectedMember) {
            alert("Please select a team member first.");
            return;
        }

        const wb = XLSX.utils.book_new();
        const matchSelected = String(selectedMember || '').trim().toLowerCase();
        const memberData = {
            distributed: filterByDate(allData.distributed).filter(d => String(d.member || '').trim().toLowerCase() === matchSelected),
            claims: filterByDate(allData.claims).filter(c => String(c.member || '').trim().toLowerCase() === matchSelected && c.submittedToPm)
        };

        // 1. Advance Given Sheet
        const wsDistributed = XLSX.utils.json_to_sheet(memberData.distributed.map(item => ({
            Date: formatDate(item.date),
            Amount: parseAmount(item.amount),
            Purpose: item.purpose
        })));
        styleSheet(wsDistributed);
        XLSX.utils.book_append_sheet(wb, wsDistributed, "Advance Given");

        // 2. Claims Details Sheet
        const wsClaims = XLSX.utils.json_to_sheet(memberData.claims.map(item => ({
            Date: formatDate(item.date),
            Amount: parseAmount(item.amount),
            Project: item.projectName || '-',
            Details: item.details
        })));
        styleSheet(wsClaims);
        XLSX.utils.book_append_sheet(wb, wsClaims, "Claim Details");

        // 3. Summary Sheet
        const totalTaken = memberData.distributed.reduce((sum, d) => sum + parseAmount(d.amount), 0);
        const totalSettled = memberData.claims.reduce((sum, c) => sum + parseAmount(c.amount), 0);

        const summaryData = [
            ['Summary Report', selectedMember],
            ['Period', `${appliedDateRange.start ? formatDate(appliedDateRange.start) : 'Start'} to ${appliedDateRange.end ? formatDate(appliedDateRange.end) : 'End'}`],
            ['', ''],
            ['Total Advances Taken', totalTaken],
            ['Total Claims Settled', totalSettled],
            ['Balance (In Hand)', totalTaken - totalSettled]
        ];

        const wsSummary = XLSX.utils.aoa_to_sheet(summaryData);
        // Style Summary
        if (wsSummary['!ref']) {
            const range = XLSX.utils.decode_range(wsSummary['!ref']);
            for (let R = range.s.r; R <= range.e.r; ++R) {
                for (let C = range.s.c; C <= range.e.c; ++C) {
                    const addr = XLSX.utils.encode_cell({ r: R, c: C });
                    if (!wsSummary[addr]) continue;

                    // Style formatting
                    wsSummary[addr].s = {
                        font: { name: "Calibri", sz: 12 },
                        alignment: { horizontal: "left" }
                    };

                    // Bold Headers (Col 0)
                    if (C === 0) wsSummary[addr].s.font.bold = true;

                    // Currency for Amounts (Col 1, Row > 2)
                    if (C === 1 && R >= 3) {
                        wsSummary[addr].t = 'n'; // Force number type if logic missed it
                        wsSummary[addr].s.numFmt = '"₹"#,##0';
                        wsSummary[addr].s.alignment.horizontal = "right";
                    }
                }
            }
            wsSummary['!cols'] = [{ wch: 25 }, { wch: 20 }];
        }
        XLSX.utils.book_append_sheet(wb, wsSummary, "Summary");

        XLSX.writeFile(wb, `${selectedMember}_Summary_Report.xlsx`);
    };

    const styleSheet = (ws, sheetType = 'default') => {
        if (!ws['!ref']) return;
        const range = XLSX.utils.decode_range(ws['!ref']);
        const headers = [];

        // Define Colors
        const THEME = {
            headerBg: { rgb: "4F81BD" }, // Primary Blue
            headerText: { rgb: "FFFFFF" },
            border: { rgb: "B4B4B4" },
            rowAlt: { rgb: "F2F2F2" }, // Light Gray
            text: { rgb: "000000" }
        };

        // Balance Sheet specific colors
        if (sheetType === 'balance_sheet') {
            // We'll handle specific cell styling in the main function or here if we detect specific headers
        }

        for (let R = range.s.r; R <= range.e.r; ++R) {
            for (let C = range.s.c; C <= range.e.c; ++C) {
                const addr = XLSX.utils.encode_cell({ r: R, c: C });
                if (!ws[addr]) continue;

                // Base Style
                const style = {
                    font: { name: "Calibri", sz: 11, color: THEME.text },
                    border: {
                        top: { style: "thin", color: THEME.border },
                        bottom: { style: "thin", color: THEME.border },
                        left: { style: "thin", color: THEME.border },
                        right: { style: "thin", color: THEME.border }
                    },
                    alignment: { vertical: "center", wrapText: true }
                };

                // Header Styling (Row 0 for regular, Row 0&1 for Balance Sheet)
                const isHeader = (sheetType === 'balance_sheet' && R <= 1) || (sheetType !== 'balance_sheet' && R === 0);

                if (isHeader) {
                    style.fill = { fgColor: THEME.headerBg };
                    style.font = { name: "Calibri", sz: 11, bold: true, color: THEME.headerText };
                    style.alignment.horizontal = "center";
                }
                // Zebra Striping for Data
                else if (R % 2 !== 0) {
                    style.fill = { fgColor: THEME.rowAlt };
                }

                // Balance Sheet Special Headers
                if (sheetType === 'balance_sheet' && R === 0) {
                    if (C <= 2) style.fill = { fgColor: { rgb: "EBF1DE" } }; // Light Green for Received
                    if (C >= 4) style.fill = { fgColor: { rgb: "FDE9D9" } }; // Light Orange for Settled
                    if (C <= 2 || C >= 4) style.font = { color: { rgb: "000000" }, bold: true };
                }

                // Specific Formatting
                if (ws[addr].t === 'n') {
                    style.numFmt = '"₹"#,##0';
                    style.alignment.horizontal = "right";
                } else if (ws[addr].v && String(ws[addr].v).match(/^\d{2}-[a-zA-Z]{3}-\d{4}$/)) {
                    style.alignment.horizontal = "center"; // Date center
                }

                ws[addr].s = style;

                // Track headers for width
                if (R === (sheetType === 'balance_sheet' ? 1 : 0)) headers.push(ws[addr].v);
            }
        }

        // Auto-width
        if (headers.length > 0) {
            // Ensure cols object exists
            if (!ws['!cols']) ws['!cols'] = [];
            // Only update if not manually set previously
            if (ws['!cols'].length === 0) {
                ws['!cols'] = headers.map(h => ({ wch: (h ? h.length : 10) + 10 }));
            }
        }
    };

    const handlePrint = () => {
        window.print();
    };



    const openDetails = (type) => {
        if (type === 'received') {
            setModalConfig({
                title: 'Advances Received Details',
                data: filteredReceived,
                columns: [
                    { header: 'Date', accessor: 'date', render: (row) => formatDate(row.date) },
                    { header: 'Received From', accessor: 'source' },
                    { header: 'Amount', accessor: 'amount', render: (row) => `₹ ${row.amount}` },
                    { header: 'Mode', accessor: 'mode' }
                ]
            });
        } else if (type === 'distributed') {
            setModalConfig({
                title: 'Advances Distributed Details',
                data: filteredDistributed,
                columns: [
                    { header: 'Date', accessor: 'date', render: (row) => formatDate(row.date) },
                    { header: 'Member', accessor: 'member' },
                    { header: 'Amount', accessor: 'amount', render: (row) => `₹ ${row.amount}` },
                    { header: 'Purpose', accessor: 'purpose' }
                ]
            });
        } else if (type === 'settled') {
            setModalConfig({
                title: 'Settled Claims Details',
                data: filteredClaims.filter(c => c.submittedToPm),
                columns: [
                    { header: 'Date', accessor: 'date', render: (row) => formatDate(row.date) },
                    { header: 'Member', accessor: 'member' },
                    { header: 'Project', accessor: 'projectName', render: (row) => row.projectName || '-' },
                    { header: 'Amount', accessor: 'amount', render: (row) => `₹ ${row.amount}` },
                    { header: 'Details', accessor: 'details' }
                ]
            });
        }
        setActiveModal(type);
    };

    if (loading) return <div style={{ padding: '24px', textAlign: 'center' }}>Loading reports data...</div>;

    const formatCurrency = (val) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(val);

    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                <div>
                    <h3 style={{ fontSize: '24px', fontWeight: '700' }}>Financial Reports</h3>
                    <p style={{ color: 'var(--text-muted)' }}>Export data and view summary statements</p>
                </div>
                <Button onClick={handlePrint} icon={Printer} variant="secondary">Print Summary</Button>
            </div>

            <div className="glass-card" style={{ padding: '32px', marginBottom: '32px' }}>
                <h4 style={{ marginBottom: '24px', textAlign: 'center', textTransform: 'uppercase', letterSpacing: '2px' }}>Balance Sheet Summary</h4>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '32px' }}>
                    <div>
                        <h5 style={{ borderBottom: '1px solid var(--glass-border)', paddingBottom: '8px', marginBottom: '16px' }}>Credits (Inflow)</h5>
                        <div
                            onClick={() => openDetails('received')}
                            style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', cursor: 'pointer', padding: '8px', borderRadius: '8px', transition: 'background-color 0.2s' }}
                            onMouseEnter={e => e.currentTarget.style.backgroundColor = 'rgba(0,0,0,0.02)'}
                            onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
                        >
                            <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>Total Advances Received <ArrowRight size={14} color="#999" /></span>
                            <span style={{ fontWeight: '600', color: 'var(--color-success)' }}>{formatCurrency(metrics.totalReceived)}</span>
                        </div>
                        <div
                            onClick={() => openDetails('settled')}
                            style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', paddingLeft: '16px', color: 'var(--text-muted)', fontSize: '13px', cursor: 'pointer', padding: '8px 8px 8px 24px', borderRadius: '8px', transition: 'background-color 0.2s' }}
                            onMouseEnter={e => e.currentTarget.style.backgroundColor = 'rgba(0,0,0,0.02)'}
                            onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
                        >
                            <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>- Settled via Claims <ArrowRight size={14} color="#999" /></span>
                            {/* Use metrics.claimsSubmitted to match Dashboard 'Claim Settled' */}
                            <span>{formatCurrency(metrics.claimsSubmitted)}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', paddingTop: '8px', borderTop: '1px dashed var(--glass-border)', fontWeight: '600' }}>
                            <span>Advance In Hand</span>
                            <span>{formatCurrency(metrics.totalReceived - metrics.claimsSubmitted)}</span>
                        </div>
                    </div>
                    <div>
                        <h5 style={{ borderBottom: '1px solid var(--glass-border)', paddingBottom: '8px', marginBottom: '16px' }}>Debits (Outflow)</h5>
                        <div
                            onClick={() => openDetails('distributed')}
                            style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', cursor: 'pointer', padding: '8px', borderRadius: '8px', transition: 'background-color 0.2s' }}
                            onMouseEnter={e => e.currentTarget.style.backgroundColor = 'rgba(0,0,0,0.02)'}
                            onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
                        >
                            <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>Total Advances Distributed <ArrowRight size={14} color="#999" /></span>
                            <span style={{ fontWeight: '600' }}>{formatCurrency(metrics.totalDistributed)}</span>
                        </div>
                    </div>
                </div>

                <div style={{ marginTop: '32px', borderTop: '2px solid var(--glass-border)', paddingTop: '16px', display: 'flex', justifyContent: 'space-between', fontSize: '18px', fontWeight: 'bold' }}>
                    <span>Net Advance In Hand</span>
                    <span style={{ color: 'var(--color-primary)' }}>{formatCurrency(metrics.inHand)}</span>
                </div>
            </div>

            <h4 style={{ marginBottom: '16px' }}>Data Export</h4>
            <div style={{ marginBottom: '24px', display: 'flex', gap: '16px', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.5)', padding: '16px', borderRadius: '12px' }}>
                <span style={{ fontWeight: '600', color: 'var(--text-muted)' }}>Global Filters:</span>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <label style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Start</label>
                    <input
                        type="date"
                        value={dateRange.start}
                        onChange={e => setDateRange({ ...dateRange, start: e.target.value })}
                        style={{ padding: '6px', borderRadius: '6px', border: '1px solid #ddd', fontSize: '14px' }}
                    />
                </div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <label style={{ fontSize: '12px', color: 'var(--text-muted)' }}>End</label>
                    <input
                        type="date"
                        value={dateRange.end}
                        onChange={e => setDateRange({ ...dateRange, end: e.target.value })}
                        style={{ padding: '6px', borderRadius: '6px', border: '1px solid #ddd', fontSize: '14px' }}
                    />
                </div>
                <div style={{ display: 'flex', gap: '8px', marginLeft: 'auto' }}>
                    <Button onClick={() => setAppliedDateRange(dateRange)}>Apply Filter</Button>
                    <Button onClick={() => { setDateRange({ start: '', end: '' }); setAppliedDateRange({ start: '', end: '' }); }} variant="secondary">Clear</Button>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '24px' }}>


                {/* Master Export */}
                <div className="glass-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px', textAlign: 'center', border: '2px solid var(--color-primary)', backgroundColor: 'rgba(37, 99, 235, 0.05)' }}>
                    <div style={{ padding: '16px', backgroundColor: 'var(--color-primary)', borderRadius: '50%' }}>
                        <FileSpreadsheet size={32} color="white" />
                    </div>
                    <div>
                        <h5 style={{ marginBottom: '4px', fontWeight: 'bold', color: 'var(--color-primary)' }}>Master Data</h5>
                        <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Complete backup & summaries</p>
                    </div>
                    <Button onClick={handleMasterExport} icon={Download} style={{ width: '100%', justifyContent: 'center' }}>Export All</Button>
                </div>

                {/* Team & Individual Export */}
                <div className="glass-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px', textAlign: 'center' }}>
                    <div style={{ padding: '16px', backgroundColor: 'rgba(0,0,0,0.05)', borderRadius: '50%' }}>
                        <FileSpreadsheet size={32} color="var(--color-primary)" />
                    </div>
                    <div>
                        <h5 style={{ marginBottom: '4px' }}>Team Report</h5>
                        <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Individual Ledger & Summary</p>
                    </div>
                    <select
                        value={selectedMember}
                        onChange={e => setSelectedMember(e.target.value)}
                        style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #ddd', fontSize: '13px' }}
                    >
                        <option value="">Select Member...</option>
                        {allData.members.map(m => (
                            <option key={m.id} value={m.name}>{m.name}</option>
                        ))}
                    </select>
                    <Button onClick={handleTeamExport} icon={Download} variant="secondary" style={{ width: '100%', justifyContent: 'center' }}>Export</Button>
                </div>
                <div className="glass-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px', textAlign: 'center' }}>
                    <div style={{ padding: '16px', backgroundColor: 'rgba(0,0,0,0.05)', borderRadius: '50%' }}>
                        <FileSpreadsheet size={32} color="var(--color-primary)" />
                    </div>
                    <div>
                        <h5 style={{ marginBottom: '4px' }}>Advances Received</h5>
                        <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Full history of funds received</p>
                    </div>
                    <Button onClick={() => handleExport('received')} icon={Download} variant="secondary" style={{ width: '100%', justifyContent: 'center' }}>Export Excel</Button>
                </div>

                <div className="glass-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px', textAlign: 'center' }}>
                    <div style={{ padding: '16px', backgroundColor: 'rgba(0,0,0,0.05)', borderRadius: '50%' }}>
                        <FileSpreadsheet size={32} color="var(--color-primary)" />
                    </div>
                    <div>
                        <h5 style={{ marginBottom: '4px' }}>Advances Distributed</h5>
                        <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Detailed distribution ledger</p>
                    </div>
                    <Button onClick={() => handleExport('distributed')} icon={Download} variant="secondary" style={{ width: '100%', justifyContent: 'center' }}>Export Excel</Button>
                </div>

                <div className="glass-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px', textAlign: 'center' }}>
                    <div style={{ padding: '16px', backgroundColor: 'rgba(0,0,0,0.05)', borderRadius: '50%' }}>
                        <FileSpreadsheet size={32} color="var(--color-primary)" />
                    </div>
                    <div>
                        <h5 style={{ marginBottom: '4px' }}>Claims Register</h5>
                        <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Status of all claims</p>
                    </div>
                    <Button onClick={() => handleExport('claims')} icon={Download} variant="secondary" style={{ width: '100%', justifyContent: 'center' }}>Export Excel</Button>
                </div>
            </div>

            {/* Drill-down Modal */}
            <Modal isOpen={!!activeModal} onClose={() => setActiveModal(null)} title={modalConfig.title} maxWidth="800px">
                <Table
                    data={modalConfig.data}
                    columns={modalConfig.columns}
                    uniqueKey={(activeModal === 'received' || activeModal === 'distributed') ? 'id' : 'id'}
                    placeholder="No records found."
                />
                <div style={{ marginTop: '16px', textAlign: 'right', fontWeight: 'bold' }}>
                    Total: {formatCurrency(modalConfig.data.reduce((sum, item) => sum + parseAmount(item.amount), 0))}
                </div>
            </Modal>
        </div>
    );
};

export default Reports;
