import React, { useEffect, useState } from 'react';
import { sheetsService } from '../services/sheets';
import FinanceChart from '../components/charts/FinanceChart';
import ClaimsChart from '../components/charts/ClaimsChart';
import CashFlowChart from '../components/charts/CashFlowChart';
import { Wallet, AlertCircle, Calendar, Download, ChevronRight, X, ChevronDown, ChevronUp, ArrowUpRight, ArrowDownLeft } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { Input } from '../components/ui/Input';
import * as XLSX from 'xlsx-js-style';
import { toDisplayDate, toISODate } from '../utils/dateUtils';

const Dashboard = () => {
    const [metrics, setMetrics] = useState({
        totalReceived: 0,
        totalDistributed: 0,
        inHand: 0,
        totalClaims: 0,
        claimsSubmitted: 0,
        claimsInHand: 0,
        pendingFromField: 0
    });
    const [chartData, setChartData] = useState([]);
    const [cashFlowData, setCashFlowData] = useState([]);
    const [recentActivity, setRecentActivity] = useState([]);

    // Raw Data for Details
    const [rawReceived, setRawReceived] = useState([]);
    const [rawDistributed, setRawDistributed] = useState([]);
    const [rawClaims, setRawClaims] = useState([]);

    // Modal State
    const [activeModal, setActiveModal] = useState(null); // 'pmBalance', 'pendingField', 'claimsInHand'
    const [dateRange, setDateRange] = useState({ start: '', end: '' });

    // Team Summary State
    const [summaryDateRange, setSummaryDateRange] = useState({ start: '', end: '' });
    const [expandedMember, setExpandedMember] = useState(null); // Track expanded row

    // Chart Details Selection
    const [periodDetails, setPeriodDetails] = useState(null); // { dateLabel: '', received: [], distributed: [], settled: [] }

    // Helper: Parse Amount
    const parseAmount = (val) => {
        if (val === undefined || val === null || val === '') return 0;
        const str = String(val).replace(/[^0-9.-]/g, '');
        const num = Number(str);
        return isNaN(num) ? 0 : num;
    };

    // Helper: Get Member Summary Data
    const getMemberSummary = () => {
        const summary = {};

        let dist = rawDistributed;
        let claims = rawClaims; // All claims compare against distributed

        if (summaryDateRange.start && summaryDateRange.end) {
            const start = new Date(summaryDateRange.start);
            const end = new Date(summaryDateRange.end);
            dist = dist.filter(d => new Date(d.date) >= start && new Date(d.date) <= end);
            claims = claims.filter(c => new Date(c.date) >= start && new Date(c.date) <= end);
        }

        const allMembers = new Set([...dist.map(d => d.member), ...claims.map(c => c.member)]);

        allMembers.forEach(member => {
            if (!member || member === 'undefined') return;
            summary[member] = { name: member, distributed: 0, claims: 0, balance: 0 };
        });

        dist.forEach(d => {
            if (summary[d.member]) summary[d.member].distributed += parseAmount(d.amount);
        });

        claims.forEach(c => {
            if (summary[c.member]) summary[c.member].claims += parseAmount(c.amount);
        });

        Object.values(summary).forEach(item => {
            item.balance = item.distributed - item.claims;
        });

        return Object.values(summary).sort((a, b) => b.balance - a.balance);
    };

    // Get Details for Expanded Member
    const getMemberDetails = (memberName) => {
        let dist = rawDistributed.filter(d => d.member === memberName);
        let claims = rawClaims.filter(c => c.member === memberName);

        if (summaryDateRange.start && summaryDateRange.end) {
            const start = new Date(summaryDateRange.start);
            const end = new Date(summaryDateRange.end);
            dist = dist.filter(d => new Date(d.date) >= start && new Date(d.date) <= end);
            claims = claims.filter(c => new Date(c.date) >= start && new Date(c.date) <= end);
        }
        return {
            distributed: dist.sort((a, b) => new Date(b.date) - new Date(a.date)),
            claims: claims.sort((a, b) => new Date(b.date) - new Date(a.date))
        };
    };

    const memberSummaryData = getMemberSummary();

    const handleSummaryExport = () => {
        const wb = XLSX.utils.book_new();

        const wsData = [
            [
                { v: 'TEAM ADVANCE SUMMARY', s: { font: { bold: true, color: { rgb: "2563EB" } }, alignment: { horizontal: "center" } } },
                null, null, null
            ],
            [
                { v: 'Team Member', s: { font: { bold: true }, border: { bottom: { style: "thin" } } } },
                { v: 'Total Advance Given', s: { font: { bold: true }, border: { bottom: { style: "thin" } }, alignment: { horizontal: "right" } } },
                { v: 'Total Claim Received', s: { font: { bold: true }, border: { bottom: { style: "thin" } }, alignment: { horizontal: "right" } } },
                { v: 'Advance In Hand', s: { font: { bold: true }, border: { bottom: { style: "thin" } }, alignment: { horizontal: "right" } } }
            ]
        ];

        memberSummaryData.forEach(item => {
            wsData.push([
                { v: item.name },
                { v: item.distributed, s: { alignment: { horizontal: "right" } } },
                { v: item.claims, s: { alignment: { horizontal: "right" } } },
                { v: Number(item.balance), s: { font: { bold: true }, fill: { fgColor: { rgb: item.balance > 0 ? "FEF2F2" : "F0FDF4" } }, alignment: { horizontal: "right" } } }
            ]);
        });

        const totalDist = memberSummaryData.reduce((sum, i) => sum + i.distributed, 0);
        const totalClaims = memberSummaryData.reduce((sum, i) => sum + i.claims, 0);
        const totalBal = memberSummaryData.reduce((sum, i) => sum + i.balance, 0);

        wsData.push([
            { v: 'Total', s: { font: { bold: true }, border: { top: { style: "thin" } } } },
            { v: totalDist, s: { font: { bold: true }, border: { top: { style: "thin" } }, alignment: { horizontal: "right" } } },
            { v: totalClaims, s: { font: { bold: true }, border: { top: { style: "thin" } }, alignment: { horizontal: "right" } } },
            { v: totalBal, s: { font: { bold: true }, border: { top: { style: "thin" } }, alignment: { horizontal: "right" } } }
        ]);

        const ws = XLSX.utils.aoa_to_sheet(wsData);
        ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 3 } }];
        ws['!cols'] = [{ wch: 25 }, { wch: 20 }, { wch: 20 }, { wch: 20 }];

        XLSX.utils.book_append_sheet(wb, ws, "Team Summary");
        XLSX.writeFile(wb, "Team_Advance_Summary.xlsx");
    };

    useEffect(() => {
        const fetchData = async () => {
            const parseAmount = (val) => {
                if (val === undefined || val === null || val === '') return 0;
                const str = String(val).replace(/[^0-9.-]/g, '');
                const num = Number(str);
                return isNaN(num) ? 0 : num;
            };

            try {
                const [received, distributed, claims] = await Promise.all([
                    sheetsService.getAdvancesReceived(),
                    sheetsService.getAdvancesDistributed(),
                    sheetsService.getClaims()
                ]);

                // Store Raw Data
                setRawReceived(received);
                setRawDistributed(distributed);
                setRawClaims(claims);

                // Calculate KPIs
                const totalReceived = received.reduce((sum, item) => sum + parseAmount(item.amount), 0);
                const totalDistributed = distributed.reduce((sum, item) => sum + parseAmount(item.amount), 0);
                const totalClaims = claims.reduce((sum, item) => sum + parseAmount(item.amount), 0);
                const claimsSubmitted = claims.filter(c => c.submittedToPm).reduce((sum, item) => sum + parseAmount(item.amount), 0);
                const claimsInHand = totalClaims - claimsSubmitted;

                const pendingFromField = totalDistributed - totalClaims;
                const pmBalance = totalReceived - claimsSubmitted;
                // Formula: Rec - (Settled + InHand) + Pending
                // (Settled + InHand) = totalClaims
                const advRequired = totalReceived - totalClaims + pendingFromField;

                setMetrics({
                    totalReceived,
                    totalDistributed,
                    inHand: advRequired, // Reusing inHand state variable for the new formula result to avoid schema changes
                    pmBalance,
                    totalClaims,
                    claimsSubmitted,
                    claimsInHand,
                    pendingFromField
                });

                // Prepare Data
                const activity = [
                    ...received.map(i => ({ ...i, type: 'received' })),
                    ...distributed.map(i => ({ ...i, type: 'distributed' }))
                ].sort((a, b) => b.id - a.id).slice(0, 5);

                setRecentActivity(activity);

                // Chart mocks (simplified update)
                setChartData([
                    { name: 'Total', received: totalReceived, distributed: totalDistributed }
                ]);

                // Cash Flow Analysis - Monthly Aggregation
                const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
                const monthlyData = {};
                const addToMonth = (dateStr, amount, key) => {
                    if (!dateStr) return;
                    const d = new Date(dateStr);
                    if (isNaN(d.getTime())) return;
                    const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
                    if (!monthlyData[monthKey]) monthlyData[monthKey] = { month: monthNames[d.getMonth()] + ' ' + d.getFullYear(), received: 0, distributed: 0, settled: 0, sortKey: monthKey };
                    monthlyData[monthKey][key] += parseAmount(amount);
                };
                received.forEach(r => addToMonth(r.date, r.amount, 'received'));
                distributed.forEach(d => addToMonth(d.date, d.amount, 'distributed'));
                claims.filter(c => c.submittedToPm).forEach(c => addToMonth(c.submittedDate || c.date, c.amount, 'settled'));
                const sortedMonths = Object.values(monthlyData).sort((a, b) => a.sortKey.localeCompare(b.sortKey));
                // Cumulative totals
                let cumRec = 0, cumDist = 0, cumSettled = 0;
                const cumulativeData = sortedMonths.map(m => {
                    cumRec += m.received;
                    cumDist += m.distributed;
                    cumSettled += m.settled;
                    return { month: m.month, received: cumRec, distributed: cumDist, settled: cumSettled };
                });
                setCashFlowData(cumulativeData);

            } catch (error) {
                console.error("Dashboard fetch error:", error);
            }
        };

        fetchData();

        // Listen for Auth Changes and Claims Sheet Toggle
        window.addEventListener('auth_change', fetchData);
        window.addEventListener('claims_sheet_change', fetchData);
        return () => {
            window.removeEventListener('auth_change', fetchData);
            window.removeEventListener('claims_sheet_change', fetchData);
        };
    }, []);

    // Chart Data Processing
    useEffect(() => {
        if (rawReceived.length === 0 && rawDistributed.length === 0 && rawClaims.length === 0) return;

        const allItems = [
            ...rawReceived.map(i => ({ ...i, type: 'received' })),
            ...rawDistributed.map(i => ({ ...i, type: 'distributed' })),
            ...rawClaims.map(i => ({ ...i, type: 'settled', date: i.submittedToPm ? i.submittedDate : i.date }))
        ].sort((a, b) => new Date(a.date) - new Date(b.date));

        if (allItems.length === 0) {
            setChartData([]);
            return;
        }

        const getGroupKey = (d) => {
            // d should be YYYY-MM-DD (from sheets normalization)
            if (!d) return 'Unknown';
            return d;
        };

        const formatDateKey = (isoDate) => {
            // Convert YYYY-MM-DD to "DD MMM" for chart
            if (!isoDate) return '';
            const d = new Date(isoDate);
            return `${d.getDate()} ${d.toLocaleString('default', { month: 'short' })}`;
        };

        const dataMap = new Map();

        // Initialize Map for Aggregation
        allItems.forEach(item => {
            const key = getGroupKey(item.date);
            if (!dataMap.has(key)) {
                dataMap.set(key, {
                    name: key,
                    fullDate: key,
                    received: 0,
                    distributed: 0,
                    settled: 0,
                    dateObj: new Date(key),
                    // Store daily values separately for details
                    dailyReceived: 0,
                    dailyDistributed: 0,
                    dailySettled: 0
                });
            }
            const entry = dataMap.get(key);
            // Add to daily totals - ensure numerical addition!
            const amount = parseAmount(item.amount);
            if (item.type === 'received') entry.dailyReceived += amount;
            else if (item.type === 'distributed') entry.dailyDistributed += amount;
            else if (item.type === 'settled') entry.dailySettled += amount;
        });

        const sortedEntries = Array.from(dataMap.values()).sort((a, b) => a.dateObj - b.dateObj);

        // Calculate Cumulative Totals
        let runningRec = 0;
        let runningDist = 0;
        let runningSet = 0;

        const processedData = sortedEntries.map(entry => {
            runningRec += entry.dailyReceived;
            runningDist += entry.dailyDistributed;
            runningSet += entry.dailySettled;

            return {
                ...entry,
                name: formatDateKey(entry.name),
                // Chart uses cumulative
                received: runningRec,
                distributed: runningDist,
                settled: runningSet,
                // Preserve daily for potential use (though we filter raw lists currently)
            };
        });

        setChartData(processedData);

    }, [rawReceived, rawDistributed, rawClaims]);

    const formatCurrency = (val) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(val);

    const handleChartClick = (pointData) => {
        if (!pointData || !pointData.fullDate) return;

        const targetDate = pointData.fullDate; // "YYYY-MM-DD"

        // Helper to match dates (handle potential time/string mismatch by normalizing to string)
        const matchesDate = (dString) => {
            if (!dString) return false;
            // If dString is ISO with T, split it. If already YYYY-MM-DD, keeps it.
            return dString.includes(targetDate) || dString.startsWith(targetDate);
        };

        const received = rawReceived.filter(i => matchesDate(i.date));
        const distributed = rawDistributed.filter(i => matchesDate(i.date));
        // For Settled, check submittedDate if exists (for PM view consistency), else date
        const settled = rawClaims.filter(i => i.submittedToPm && matchesDate(i.submittedDate || i.date));

        setPeriodDetails({
            dateLabel: pointData.name, // "DD MMM"
            dateFull: pointData.fullDate,
            totals: {
                received: pointData.received,
                distributed: pointData.distributed,
                settled: pointData.settled
            },
            received,
            distributed,
            settled
        });

        // Scroll to details
        setTimeout(() => {
            document.getElementById('chart-details-section')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }, 100);
    };

    // --- Pending From Field: Member-wise Summary ---
    const getPendingFieldData = () => {
        const memberData = {};
        rawDistributed.forEach(d => {
            const name = (d.member || '').trim();
            const key = name.toLowerCase();
            if (!key) return;
            if (!memberData[key]) memberData[key] = { name, advance: 0, claims: 0 };
            memberData[key].advance += parseAmount(d.amount);
        });
        rawClaims.forEach(c => {
            const name = (c.member || '').trim();
            const key = name.toLowerCase();
            if (!key) return;
            if (!memberData[key]) memberData[key] = { name, advance: 0, claims: 0 };
            memberData[key].claims += parseAmount(c.amount);
        });
        const allMembers = Object.values(memberData);
        const pending = allMembers
            .filter(m => m.advance > m.claims)
            .map(m => ({ ...m, pending: m.advance - m.claims }))
            .sort((a, b) => b.pending - a.pending);
        const exceed = allMembers
            .filter(m => m.claims > m.advance)
            .map(m => ({ ...m, exceed: m.claims - m.advance }))
            .sort((a, b) => b.exceed - a.exceed);
        const totalPending = pending.reduce((s, m) => s + m.pending, 0);
        const totalExceed = exceed.reduce((s, m) => s + m.exceed, 0);
        return { pending, exceed, totalPending, totalExceed, grandTotal: totalPending - totalExceed };
    };

    const pendingFieldData = activeModal === 'pendingField' ? getPendingFieldData() : { pending: [], exceed: [], totalPending: 0, totalExceed: 0, grandTotal: 0 };

    // --- Dynamic Data Filtering ---
    const getFilteredLists = () => {
        let leftList = [];
        let rightList = [];
        let labels = { left: '', right: '', title: '' };

        if (activeModal === 'pmBalance') {
            labels = { title: 'Adv In Hand (PM) - Breakdown', left: 'Total Received', right: 'Claims Settled' };
            leftList = rawReceived;
            rightList = rawClaims.filter(c => c.submittedToPm);
        } else if (activeModal === 'pendingField') {
            labels = { title: 'Pending From Field - Breakdown', left: '', right: '' };
            // pendingField uses a separate summary view, leftList/rightList not used
            leftList = [];
            rightList = [];
        } else if (activeModal === 'claimsInHand') {
            labels = { title: 'Claims In Hand - Breakdown', left: 'Claims Pending Submission', right: '' };
            leftList = rawClaims.filter(c => !c.submittedToPm);
            rightList = [];
        } else if (activeModal === 'advRequired') {
            labels = { title: 'Advance Required Analysis', left: 'Advances Received', right: 'Total Claims (Settled + In Hand)' };
            leftList = rawReceived;
            rightList = rawClaims;
        }

        // Apply Date Filter
        if (dateRange.start && dateRange.end) {
            const start = new Date(dateRange.start);
            const end = new Date(dateRange.end);

            leftList = leftList.filter(i => {
                const d = new Date(i.date);
                return d >= start && d <= end;
            });

            rightList = rightList.filter(i => {
                // For Claims Settled (right list in PM balance, Claims In Hand), prefer submittedDate
                // For Total Claims (right list in Pending Field), use date
                const dateKey = (activeModal === 'pmBalance' || activeModal === 'claimsInHand') ? (i.submittedDate || i.date) : i.date;
                const d = new Date(dateKey);
                return d >= start && d <= end;
            });
        }

        return { leftList, rightList, labels };
    };

    const { leftList, rightList, labels } = getFilteredLists();

    // --- Export Logic ---
    const handleExport = () => {
        const wb = XLSX.utils.book_new();

        const wsData = [
            [ // Title Row
                { v: labels.left.toUpperCase(), s: { font: { bold: true, color: { rgb: "22C55E" } }, alignment: { horizontal: "center" } } },
                null, null, null,
                { v: (labels.right || '').toUpperCase(), s: { font: { bold: true, color: { rgb: "F59E0B" } }, alignment: { horizontal: "center" } } },
                null, null, null
            ],
            [ // Header Row
                { v: 'Date', s: { font: { bold: true }, border: { bottom: { style: "thin" } } } },
                { v: 'Name/Source', s: { font: { bold: true }, border: { bottom: { style: "thin" } } } },
                { v: 'Amount', s: { font: { bold: true }, border: { bottom: { style: "thin" } }, alignment: { horizontal: "right" } } },
                null, // Gap
                { v: 'Date', s: { font: { bold: true }, border: { bottom: { style: "thin" } } } },
                { v: 'Name/Member', s: { font: { bold: true }, border: { bottom: { style: "thin" } } } },
                { v: 'Details', s: { font: { bold: true }, border: { bottom: { style: "thin" } } } },
                { v: 'Amount', s: { font: { bold: true }, border: { bottom: { style: "thin" } }, alignment: { horizontal: "right" } } }
            ]
        ];

        // Determine max rows needed
        const maxRows = Math.max(leftList.length, rightList.length);
        let totalLeft = 0;
        let totalRight = 0;

        for (let i = 0; i < maxRows; i++) {
            const left = leftList[i];
            const right = rightList[i];

            const row = [];

            // Left Data
            if (left) {
                const amt = parseAmount(left.amount);
                totalLeft += amt;
                row.push({ v: toDisplayDate(left.date) });
                // Handle different keys: source (Received), member (Distributed/Claims)
                const name = left.source || left.member || '';
                row.push({ v: name });
                row.push({ v: amt, t: 'n', s: { alignment: { horizontal: "right" }, numFmt: "#,##0" } });
            } else {
                row.push(null, null, null);
            }

            // Gap
            row.push(null);

            // Right Data
            if (right) {
                const amt = parseAmount(right.amount);
                totalRight += amt;
                const dateKey = (activeModal === 'pmBalance' || activeModal === 'claimsInHand') ? (right.submittedDate || right.date) : right.date;
                row.push({ v: toDisplayDate(dateKey) });
                row.push({ v: right.member || right.source || '' });
                row.push({ v: right.details || '-' });
                row.push({ v: amt, t: 'n', s: { alignment: { horizontal: "right" }, numFmt: "#,##0" } });
            } else {
                row.push(null, null, null, null);
            }

            wsData.push(row);
        }

        // Total Row
        wsData.push([
            { v: 'Total', s: { font: { bold: true }, border: { top: { style: "thin" } } } },
            null,
            { v: totalLeft, s: { font: { bold: true }, border: { top: { style: "thin" } }, alignment: { horizontal: "right" } } },
            null,
            { v: 'Total', s: { font: { bold: true }, border: { top: { style: "thin" } } } },
            null,
            null,
            { v: totalRight, s: { font: { bold: true }, border: { top: { style: "thin" } }, alignment: { horizontal: "right" } } }
        ]);

        const wsBreakdown = XLSX.utils.aoa_to_sheet(wsData);

        // Merge Headers
        wsBreakdown['!merges'] = [
            { s: { r: 0, c: 0 }, e: { r: 0, c: 2 } }, // Merge A1:C1
            { s: { r: 0, c: 4 }, e: { r: 0, c: 7 } }  // Merge E1:H1 (Expanded)
        ];

        // Column Widths
        wsBreakdown['!cols'] = [
            { wch: 12 }, { wch: 20 }, { wch: 12 }, // Rec
            { wch: 4 },                          // Gap
            { wch: 12 }, { wch: 20 }, { wch: 25 }, { wch: 12 }  // Claim (Added Details width)
        ];

        XLSX.utils.book_append_sheet(wb, wsBreakdown, "Detailed Breakdown");
        XLSX.writeFile(wb, "Finance_Breakdown_Report.xlsx");
    };

    return (
        <div>
            <div className="dashboard-grid-mobile" style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: '24px' }}>
                {/* KPI: PM Balance (Clickable) */}
                <div
                    className="glass-card kpi-card-mobile"
                    onClick={() => setActiveModal('pmBalance')}
                    style={{
                        gridColumn: 'span 3',
                        padding: '24px',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        borderLeft: '4px solid var(--color-primary)',
                        cursor: 'pointer',
                        transition: 'transform 0.2s'
                    }}
                    onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-2px)'}
                    onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
                >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                        <div>
                            <p style={{ color: 'var(--text-muted)', fontSize: '14px', marginBottom: '4px' }}>Adv In Hand (PM)</p>
                            <h2 style={{ fontSize: '28px', fontWeight: '700', color: 'var(--text-main)' }}>{formatCurrency(metrics.pmBalance)}</h2>
                        </div>
                        <div style={{ padding: '10px', borderRadius: '50%', backgroundColor: 'hsla(var(--primary-hue), 90%, 56%, 0.1)', color: 'var(--color-primary)' }}>
                            <Wallet size={20} />
                        </div>
                    </div>
                    <div style={{ marginTop: '16px', fontSize: '11px', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span>Adv Rec:</span> <span style={{ fontWeight: '600' }}>{formatCurrency(metrics.totalReceived)}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span>Claim Settled:</span> <span style={{ fontWeight: '600' }}>{formatCurrency(metrics.claimsSubmitted)}</span>
                        </div>
                    </div>
                </div>

                {/* KPI: Pending Claims from Field (Clickable) */}
                <div
                    className="glass-card kpi-card-mobile"
                    onClick={() => setActiveModal('pendingField')}
                    style={{
                        gridColumn: 'span 3',
                        padding: '24px',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        borderLeft: '4px solid var(--color-warning)',
                        cursor: 'pointer',
                        transition: 'transform 0.2s'
                    }}
                    onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-2px)'}
                    onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
                >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                        <div>
                            <p style={{ color: 'var(--text-muted)', fontSize: '14px', marginBottom: '4px' }}>Pending From Field</p>
                            <h2 style={{ fontSize: '28px', fontWeight: '700', color: 'var(--text-main)' }}>{formatCurrency(metrics.pendingFromField)}</h2>
                        </div>
                        <div style={{ padding: '10px', borderRadius: '50%', backgroundColor: 'hsla(var(--warning-hue), 90%, 60%, 0.1)', color: 'var(--color-warning)' }}>
                            <AlertCircle size={20} />
                        </div>
                    </div>
                    <div style={{ marginTop: '16px', fontSize: '11px', color: 'var(--text-muted)' }}>
                        Distributed: <span style={{ fontWeight: '600' }}>{formatCurrency(metrics.totalDistributed)}</span>
                    </div>
                </div>

                {/* KPI: Claims In Hand (Clickable) */}
                <div
                    className="glass-card kpi-card-mobile"
                    onClick={() => setActiveModal('claimsInHand')}
                    style={{
                        gridColumn: 'span 3',
                        padding: '24px',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        borderLeft: '4px solid var(--color-success)',
                        cursor: 'pointer',
                        transition: 'transform 0.2s'
                    }}
                    onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-2px)'}
                    onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
                >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                        <div>
                            <p style={{ color: 'var(--text-muted)', fontSize: '14px', marginBottom: '4px' }}>Claims In Hand</p>
                            <h2 style={{ fontSize: '28px', fontWeight: '700', color: 'var(--text-main)' }}>{formatCurrency(metrics.claimsInHand)}</h2>
                        </div>
                        <div style={{ padding: '10px', borderRadius: '50%', backgroundColor: 'hsla(var(--success-hue), 76%, 45%, 0.1)', color: 'var(--color-success)' }}>
                            <ArrowDownLeft size={20} />
                        </div>
                    </div>
                    <div style={{ marginTop: '16px', fontSize: '11px', color: 'var(--text-muted)' }}>
                        Ready to submit to PM
                    </div>
                </div>

                {/* KPI: Advance Required (Zero Settlement) */}
                <div
                    className="glass-card kpi-card-mobile"
                    onClick={() => setActiveModal('advRequired')}
                    style={{
                        gridColumn: 'span 3',
                        padding: '24px',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        borderLeft: '4px solid var(--color-danger)',
                        cursor: 'pointer',
                        transition: 'transform 0.2s'
                    }}
                    onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-2px)'}
                    onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
                >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                        <div>
                            <p style={{ color: 'var(--text-muted)', fontSize: '14px', marginBottom: '4px' }}>Adv Req (Zero Settl.)</p>
                            {/* Negative inHand means we need money (Requirement) */}
                            <h2 style={{ fontSize: '28px', fontWeight: '700', color: 'var(--color-danger)' }}>
                                {formatCurrency(metrics.inHand)}
                            </h2>
                        </div>
                        <div style={{ padding: '10px', borderRadius: '50%', backgroundColor: 'rgba(239, 68, 68, 0.1)', color: 'var(--color-danger)' }}>
                            <Wallet size={20} />
                        </div>
                    </div>
                    <div style={{ marginTop: '16px', fontSize: '11px', color: 'var(--text-muted)' }}>
                        Calc: Rec - (Settled + InHand) + Pending
                    </div>
                </div>

                {/* Chart: Cash Flow */}
                <div className="glass-card dashboard-span-full" style={{ gridColumn: 'span 8', height: '400px', padding: '24px', display: 'flex', flexDirection: 'column' }}>
                    <h4 style={{ marginBottom: '24px' }}>Advance Flow Overview</h4>
                    <div style={{ flex: 1 }}>
                        <FinanceChart data={[
                            { name: 'Adv Received', value: metrics.totalReceived, fill: 'var(--color-primary)' },
                            { name: 'Adv Distributed', value: metrics.totalDistributed, fill: 'var(--color-warning)' },
                            { name: 'Claim Settled', value: metrics.claimsSubmitted, fill: 'var(--color-success)' }
                        ]} />
                    </div>
                </div>

                {/* Last 10 Advances Distributed */}
                <div className="glass-card dashboard-span-full" style={{ gridColumn: 'span 4', height: '400px', padding: '24px', display: 'flex', flexDirection: 'column' }}>
                    <h4 style={{ marginBottom: '16px' }}>Last 10 Advances Distributed</h4>
                    <div style={{ flex: 1, overflowY: 'auto' }}>
                        <table style={{ width: '100%', fontSize: '12px', borderCollapse: 'collapse' }}>
                            <thead>
                                <tr style={{ borderBottom: '2px solid #eee' }}>
                                    <th style={{ textAlign: 'left', padding: '8px 6px', fontWeight: '600', color: 'var(--text-muted)' }}>Date</th>
                                    <th style={{ textAlign: 'left', padding: '8px 6px', fontWeight: '600', color: 'var(--text-muted)' }}>Member</th>
                                    <th style={{ textAlign: 'right', padding: '8px 6px', fontWeight: '600', color: 'var(--text-muted)' }}>Amount</th>
                                </tr>
                            </thead>
                            <tbody>
                                {[...rawDistributed].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 10).map((item, idx) => (
                                    <tr key={idx} style={{ borderBottom: '1px solid #f5f5f5' }}>
                                        <td style={{ padding: '7px 6px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>{toDisplayDate(item.date)}</td>
                                        <td style={{ padding: '7px 6px', fontWeight: '500' }}>{item.member}</td>
                                        <td style={{ padding: '7px 6px', textAlign: 'right', fontWeight: '600', color: 'var(--color-primary)' }}>{formatCurrency(parseAmount(item.amount))}</td>
                                    </tr>
                                ))}
                                {rawDistributed.length === 0 && (
                                    <tr><td colSpan={3} style={{ padding: '20px', textAlign: 'center', color: '#999' }}>No data</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Cash Flow Analysis */}
                <div className="glass-card dashboard-span-full" style={{ gridColumn: 'span 12', height: '420px', padding: '24px', display: 'flex', flexDirection: 'column' }}>
                    <div style={{ marginBottom: '8px' }}>
                        <h4 style={{ marginBottom: '4px' }}>Cash Flow Analysis</h4>
                        <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Cumulative: Adv Received vs Claims Settled vs Adv Distributed</p>
                    </div>
                    <div style={{ flex: 1 }}>
                        <CashFlowChart data={cashFlowData} />
                    </div>
                </div>

                {/* Chart Details Section (Conditional) */}
                {periodDetails && (
                    <div id="chart-details-section" className="glass-card" style={{ gridColumn: 'span 12', padding: '24px', backgroundColor: '#f8fafc', border: '1px solid var(--color-primary)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                            <div>
                                <h4 style={{ color: 'var(--color-primary)', marginBottom: '4px' }}>Status as of {periodDetails.dateLabel}</h4>
                                <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Showing cumulative totals up to this date.</p>
                            </div>
                            <Button size="sm" variant="secondary" onClick={() => setPeriodDetails(null)} icon={X}>Close</Button>
                        </div>

                        {/* Cumulative Totals Cards */}
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', marginBottom: '24px' }}>
                            <div style={{ padding: '12px', background: 'white', borderRadius: '8px', border: '1px solid #e2e8f0', borderLeft: '4px solid var(--color-primary)' }}>
                                <p style={{ fontSize: '12px', color: '#64748b' }}>Total Received</p>
                                <p style={{ fontSize: '18px', fontWeight: '700', color: 'var(--color-primary)' }}>{formatCurrency(periodDetails.totals.received)}</p>
                            </div>
                            <div style={{ padding: '12px', background: 'white', borderRadius: '8px', border: '1px solid #e2e8f0', borderLeft: '4px solid var(--color-warning)' }}>
                                <p style={{ fontSize: '12px', color: '#64748b' }}>Total Distributed</p>
                                <p style={{ fontSize: '18px', fontWeight: '700', color: 'var(--color-warning)' }}>{formatCurrency(periodDetails.totals.distributed)}</p>
                            </div>
                            <div style={{ padding: '12px', background: 'white', borderRadius: '8px', border: '1px solid #e2e8f0', borderLeft: '4px solid var(--color-success)' }}>
                                <p style={{ fontSize: '12px', color: '#64748b' }}>Total Settled</p>
                                <p style={{ fontSize: '18px', fontWeight: '700', color: 'var(--color-success)' }}>{formatCurrency(periodDetails.totals.settled)}</p>
                            </div>
                        </div>

                        <h5 style={{ marginBottom: '16px', fontSize: '14px', fontWeight: '600' }}>Transactions on {periodDetails.dateLabel}:</h5>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '24px' }}>
                            {/* Received */}
                            <div>
                                <h5 style={{ marginBottom: '8px', color: 'var(--color-primary)', borderBottom: '2px solid var(--color-primary)', paddingBottom: '4px' }}>Adv Received</h5>
                                {periodDetails.received.length === 0 ? <p style={{ fontSize: '13px', color: '#999' }}>No data.</p> : (
                                    <table style={{ width: '100%', fontSize: '12px' }}>
                                        <tbody>
                                            {periodDetails.received.map((r, i) => (
                                                <tr key={i} style={{ borderBottom: '1px solid #e2e8f0' }}>
                                                    <td style={{ padding: '4px' }}>{r.source}</td>
                                                    <td style={{ padding: '4px', textAlign: 'right', fontWeight: 'bold' }}>{formatCurrency(r.amount)}</td>
                                                </tr>
                                            ))}
                                            <tr style={{ fontWeight: 'bold', backgroundColor: '#e0f2fe' }}>
                                                <td style={{ padding: '4px' }}>Total</td>
                                                <td style={{ padding: '4px', textAlign: 'right' }}>{formatCurrency(periodDetails.received.reduce((s, i) => s + Number(i.amount), 0))}</td>
                                            </tr>
                                        </tbody>
                                    </table>
                                )}
                            </div>

                            {/* Distributed */}
                            <div>
                                <h5 style={{ marginBottom: '8px', color: 'var(--color-warning)', borderBottom: '2px solid var(--color-warning)', paddingBottom: '4px' }}>Adv Distributed</h5>
                                {periodDetails.distributed.length === 0 ? <p style={{ fontSize: '13px', color: '#999' }}>No data.</p> : (
                                    <table style={{ width: '100%', fontSize: '12px' }}>
                                        <tbody>
                                            {periodDetails.distributed.map((d, i) => (
                                                <tr key={i} style={{ borderBottom: '1px solid #e2e8f0' }}>
                                                    <td style={{ padding: '4px' }}>{d.member}</td>
                                                    <td style={{ padding: '4px', textAlign: 'right', fontWeight: 'bold' }}>{formatCurrency(d.amount)}</td>
                                                </tr>
                                            ))}
                                            <tr style={{ fontWeight: 'bold', backgroundColor: '#fef3c7' }}>
                                                <td style={{ padding: '4px' }}>Total</td>
                                                <td style={{ padding: '4px', textAlign: 'right' }}>{formatCurrency(periodDetails.distributed.reduce((s, i) => s + Number(i.amount), 0))}</td>
                                            </tr>
                                        </tbody>
                                    </table>
                                )}
                            </div>

                            {/* Settled */}
                            <div>
                                <h5 style={{ marginBottom: '8px', color: 'var(--color-success)', borderBottom: '2px solid var(--color-success)', paddingBottom: '4px' }}>Claims Settled</h5>
                                {periodDetails.settled.length === 0 ? <p style={{ fontSize: '13px', color: '#999' }}>No data.</p> : (
                                    <table style={{ width: '100%', fontSize: '12px' }}>
                                        <tbody>
                                            {periodDetails.settled.map((c, i) => (
                                                <tr key={i} style={{ borderBottom: '1px solid #e2e8f0' }}>
                                                    <td style={{ padding: '4px' }}>{c.member}</td>
                                                    <td style={{ padding: '4px', textAlign: 'right', fontWeight: 'bold' }}>{formatCurrency(c.amount)}</td>
                                                </tr>
                                            ))}
                                            <tr style={{ fontWeight: 'bold', backgroundColor: '#dcfce7' }}>
                                                <td style={{ padding: '4px' }}>Total</td>
                                                <td style={{ padding: '4px', textAlign: 'right' }}>{formatCurrency(periodDetails.settled.reduce((s, i) => s + Number(i.amount), 0))}</td>
                                            </tr>
                                        </tbody>
                                    </table>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* Recent Activity Table */}
                <div className="glass-card" style={{ gridColumn: 'span 12', padding: '24px' }}>
                    <h4 style={{ marginBottom: '16px' }}>Recent Transactions</h4>
                    <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                            <thead>
                                <tr style={{ borderBottom: '1px solid var(--glass-border)', textAlign: 'left' }}>
                                    <th style={{ padding: '12px', color: 'var(--text-muted)', fontWeight: '500', fontSize: '14px' }}>Date</th>
                                    <th style={{ padding: '12px', color: 'var(--text-muted)', fontWeight: '500', fontSize: '14px' }}>Type</th>
                                    <th style={{ padding: '12px', color: 'var(--text-muted)', fontWeight: '500', fontSize: '14px' }}>Amount</th>
                                    <th style={{ padding: '12px', color: 'var(--text-muted)', fontWeight: '500', fontSize: '14px' }}>Details</th>
                                </tr>
                            </thead>
                            <tbody>
                                {recentActivity.map((item, idx) => (
                                    <tr key={idx} style={{ borderBottom: '1px solid rgba(0,0,0,0.02)' }}>
                                        <td style={{ padding: '16px 12px', fontSize: '14px' }}>{toDisplayDate(item.date)}</td>
                                        <td style={{ padding: '16px 12px', fontSize: '14px' }}>
                                            <span style={{
                                                padding: '4px 12px', borderRadius: '12px', fontSize: '12px',
                                                backgroundColor: item.type === 'received' ? 'hsla(var(--success-hue), 76%, 45%, 0.1)' : 'hsla(var(--primary-hue), 90%, 56%, 0.1)',
                                                color: item.type === 'received' ? 'var(--color-success)' : 'var(--color-primary)'
                                            }}>
                                                {item.type === 'received' ? 'Received' : 'Distributed'}
                                            </span>
                                        </td>
                                        <td style={{ padding: '16px 12px', fontWeight: '600' }}>{formatCurrency(parseAmount(item.amount))}</td>
                                        <td style={{ padding: '16px 12px', color: 'var(--text-muted)', fontSize: '14px' }}>
                                            {item.type === 'received' ? item.mode : (item.member ? `${item.member} - ${item.purpose}` : item.purpose)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Team Advance Summary Section */}
                <div className="glass-card" style={{ gridColumn: 'span 12', padding: '24px', marginTop: '0px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px', marginBottom: '16px' }}>
                        <div>
                            <h4 style={{ marginBottom: '4px' }}>Team Advance Summary</h4>
                            <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Overview of advances given vs claims received per member</p>
                        </div>
                        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                            <Input
                                type="date"
                                value={summaryDateRange.start}
                                onChange={e => setSummaryDateRange({ ...summaryDateRange, start: e.target.value })}
                                style={{ width: '140px' }}
                            />
                            <span style={{ color: 'var(--text-muted)' }}>-</span>
                            <Input
                                type="date"
                                value={summaryDateRange.end}
                                onChange={e => setSummaryDateRange({ ...summaryDateRange, end: e.target.value })}
                                style={{ width: '140px' }}
                            />
                            <Button onClick={handleSummaryExport} icon={Download} variant="primary">Export</Button>
                        </div>
                    </div>

                    <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px' }}>
                            <thead>
                                <tr style={{ borderBottom: '2px solid var(--glass-border)', textAlign: 'left', backgroundColor: 'rgba(0,0,0,0.02)' }}>
                                    <th style={{ padding: '12px', fontWeight: '600', color: 'var(--text-main)' }}>Team Member</th>
                                    <th style={{ padding: '12px', textAlign: 'right', fontWeight: '600', color: 'var(--color-primary)' }}>Total Advance Given</th>
                                    <th style={{ padding: '12px', textAlign: 'right', fontWeight: '600', color: 'var(--color-warning)' }}>Total Claim Received</th>
                                    <th style={{ padding: '12px', textAlign: 'right', fontWeight: '600', color: 'var(--text-main)' }}>Advance In Hand</th>
                                </tr>
                            </thead>
                            <tbody>
                                {memberSummaryData.length === 0 ? (
                                    <tr>
                                        <td colSpan="4" style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)' }}>No data available for the selected range</td>
                                    </tr>
                                ) : (
                                    memberSummaryData.map((item, idx) => {
                                        const isExpanded = expandedMember === item.name;
                                        const details = isExpanded ? getMemberDetails(item.name) : null;

                                        return (
                                            <React.Fragment key={idx}>
                                                <tr
                                                    style={{ borderBottom: isExpanded ? 'none' : '1px solid var(--glass-border)', cursor: 'pointer', backgroundColor: isExpanded ? 'rgba(0,0,0,0.01)' : 'transparent' }}
                                                    onClick={() => setExpandedMember(isExpanded ? null : item.name)}
                                                >
                                                    <td style={{ padding: '12px', fontWeight: '500', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                        {isExpanded ? <ChevronUp size={16} color="var(--text-muted)" /> : <ChevronDown size={16} color="var(--text-muted)" />}
                                                        {item.name}
                                                    </td>
                                                    <td style={{ padding: '12px', textAlign: 'right' }}>{formatCurrency(item.distributed)}</td>
                                                    <td style={{ padding: '12px', textAlign: 'right' }}>{formatCurrency(item.claims)}</td>
                                                    <td style={{ padding: '12px', textAlign: 'right' }}>
                                                        <span style={{
                                                            fontWeight: '700',
                                                            color: item.balance > 0 ? 'var(--color-danger)' : 'var(--color-success)',
                                                            backgroundColor: item.balance > 0 ? 'rgba(239, 68, 68, 0.1)' : 'rgba(34, 197, 94, 0.1)',
                                                            padding: '4px 8px',
                                                            borderRadius: '4px'
                                                        }}>
                                                            {formatCurrency(item.balance)}
                                                        </span>
                                                    </td>
                                                </tr>
                                                {isExpanded && (
                                                    <tr style={{ borderBottom: '1px solid var(--glass-border)', backgroundColor: 'rgba(0,0,0,0.01)' }}>
                                                        <td colSpan="4" style={{ padding: '0 24px 24px 24px' }}>
                                                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px', padding: '16px', backgroundColor: 'var(--bg-card)', borderRadius: '12px', border: '1px solid var(--glass-border)' }}>

                                                                {/* Distributed History */}
                                                                <div>
                                                                    <h5 style={{ marginBottom: '12px', color: 'var(--color-primary)', fontSize: '13px', borderBottom: '1px solid #eee', paddingBottom: '8px' }}>Advance History</h5>
                                                                    {details.distributed.length === 0 ? <p style={{ fontSize: '12px', color: '#999' }}>No advances.</p> : (
                                                                        <div style={{ maxHeight: '200px', overflowY: 'auto' }}>
                                                                            <table style={{ width: '100%', fontSize: '12px', borderCollapse: 'collapse' }}>
                                                                                <tbody>
                                                                                    {details.distributed.map((d, i) => (
                                                                                        <tr key={i} style={{ borderBottom: '1px solid #f5f5f5' }}>
                                                                                            <td style={{ padding: '6px 0', color: '#666' }}>{toDisplayDate(d.date)}</td>
                                                                                            <td style={{ padding: '6px 8px' }}>{d.purpose}</td>
                                                                                            <td style={{ padding: '6px 0', textAlign: 'right', fontWeight: '500' }}>{formatCurrency(d.amount)}</td>
                                                                                        </tr>
                                                                                    ))}
                                                                                </tbody>
                                                                            </table>
                                                                        </div>
                                                                    )}
                                                                </div>

                                                                {/* claims History */}
                                                                <div>
                                                                    <h5 style={{ marginBottom: '12px', color: 'var(--color-warning)', fontSize: '13px', borderBottom: '1px solid #eee', paddingBottom: '8px' }}>Claims History</h5>
                                                                    {details.claims.length === 0 ? <p style={{ fontSize: '12px', color: '#999' }}>No claims.</p> : (
                                                                        <div style={{ maxHeight: '200px', overflowY: 'auto' }}>
                                                                            <table style={{ width: '100%', fontSize: '12px', borderCollapse: 'collapse' }}>
                                                                                <tbody>
                                                                                    {details.claims.map((c, i) => (
                                                                                        <tr key={i} style={{ borderBottom: '1px solid #f5f5f5' }}>
                                                                                            <td style={{ padding: '6px 0', color: '#666' }}>{toDisplayDate(c.date)}</td>
                                                                                            <td style={{ padding: '6px 8px' }}>{c.details || '-'}</td>
                                                                                            <td style={{ padding: '6px 0', textAlign: 'right', fontWeight: '500' }}>{formatCurrency(c.amount)}</td>
                                                                                        </tr>
                                                                                    ))}
                                                                                </tbody>
                                                                            </table>
                                                                        </div>
                                                                    )}
                                                                </div>

                                                            </div>
                                                        </td>
                                                    </tr>
                                                )}
                                            </React.Fragment>
                                        );
                                    })
                                )}
                                {/* Total Row */}
                                {memberSummaryData.length > 0 && (
                                    <tr style={{ borderTop: '2px solid var(--glass-border)', backgroundColor: 'rgba(0,0,0,0.02)', fontWeight: '700' }}>
                                        <td style={{ padding: '12px' }}>Total</td>
                                        <td style={{ padding: '12px', textAlign: 'right' }}>{formatCurrency(memberSummaryData.reduce((sum, i) => sum + i.distributed, 0))}</td>
                                        <td style={{ padding: '12px', textAlign: 'right' }}>{formatCurrency(memberSummaryData.reduce((sum, i) => sum + i.claims, 0))}</td>
                                        <td style={{ padding: '12px', textAlign: 'right' }}>{formatCurrency(memberSummaryData.reduce((sum, i) => sum + i.balance, 0))}</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

            </div>

            {/* Generic Detail View Modal */}
            <Modal
                isOpen={!!activeModal}
                onClose={() => setActiveModal(null)}
                title={labels.title}
                maxWidth="900px"
            >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>

                    {/* Pending From Field: Member-wise Summary */}
                    {activeModal === 'pendingField' ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            {/* Export Button */}
                            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                                <Button onClick={() => {
                                    const wb = XLSX.utils.book_new();
                                    const wsData = [
                                        [
                                            { v: 'PENDING FROM FIELD - BREAKDOWN', s: { font: { bold: true, sz: 14 }, alignment: { horizontal: 'center' } } },
                                            null, null, null, null
                                        ],
                                        [],
                                        [
                                            { v: 'Member', s: { font: { bold: true }, border: { bottom: { style: 'thin' } } } },
                                            { v: 'Advance Given', s: { font: { bold: true }, border: { bottom: { style: 'thin' } }, alignment: { horizontal: 'right' } } },
                                            { v: 'Claims Received', s: { font: { bold: true }, border: { bottom: { style: 'thin' } }, alignment: { horizontal: 'right' } } },
                                            { v: 'Pending', s: { font: { bold: true }, border: { bottom: { style: 'thin' } }, alignment: { horizontal: 'right' } } },
                                            { v: 'Exceed Claim', s: { font: { bold: true }, border: { bottom: { style: 'thin' } }, alignment: { horizontal: 'right' } } }
                                        ]
                                    ];
                                    pendingFieldData.pending.forEach(m => {
                                        wsData.push([
                                            { v: m.name },
                                            { v: m.advance, t: 'n', s: { numFmt: '#,##0', alignment: { horizontal: 'right' }, font: { color: { rgb: '2563EB' } } } },
                                            { v: m.claims, t: 'n', s: { numFmt: '#,##0', alignment: { horizontal: 'right' }, font: { color: { rgb: '22C55E' } } } },
                                            { v: m.pending, t: 'n', s: { numFmt: '#,##0', alignment: { horizontal: 'right' }, font: { bold: true, color: { rgb: 'EF4444' } } } },
                                            null
                                        ]);
                                    });
                                    pendingFieldData.exceed.forEach(m => {
                                        wsData.push([
                                            { v: m.name },
                                            { v: m.advance, t: 'n', s: { numFmt: '#,##0', alignment: { horizontal: 'right' }, font: { color: { rgb: '2563EB' } } } },
                                            { v: m.claims, t: 'n', s: { numFmt: '#,##0', alignment: { horizontal: 'right' }, font: { color: { rgb: '22C55E' } } } },
                                            null,
                                            { v: -m.exceed, t: 'n', s: { numFmt: '#,##0', alignment: { horizontal: 'right' }, font: { bold: true, color: { rgb: '7C3AED' } } } }
                                        ]);
                                    });
                                    wsData.push([]);
                                    wsData.push([
                                        null, null, null,
                                        { v: `Total Pending=${pendingFieldData.totalPending}`, s: { font: { bold: true, color: { rgb: 'EF4444' } } } },
                                        { v: `Total Exceed Claim=${-pendingFieldData.totalExceed}`, s: { font: { bold: true, color: { rgb: '7C3AED' } } } }
                                    ]);
                                    wsData.push([
                                        null, null, null, null,
                                        { v: pendingFieldData.grandTotal, t: 'n', s: { font: { bold: true, sz: 13 }, numFmt: '#,##0', alignment: { horizontal: 'right' }, border: { top: { style: 'thin' } } } }
                                    ]);
                                    const ws = XLSX.utils.aoa_to_sheet(wsData);
                                    ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 4 } }];
                                    ws['!cols'] = [{ wch: 18 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 20 }];
                                    XLSX.utils.book_append_sheet(wb, ws, 'Pending From Field');
                                    XLSX.writeFile(wb, 'Pending_From_Field_Breakdown.xlsx');
                                }} icon={Download} variant="primary">Export to Excel</Button>
                            </div>

                            {/* Section 1: Members with Pending Claims */}
                            <div style={{ backgroundColor: 'var(--glass-bg)', padding: '16px', borderRadius: '12px', border: '1px solid var(--glass-border)' }}>
                                <h4 style={{ marginBottom: '16px', color: 'var(--color-warning)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <AlertCircle size={16} /> Members with Pending Claims
                                </h4>
                                <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
                                    <table style={{ width: '100%', fontSize: '13px', borderCollapse: 'collapse' }}>
                                        <thead>
                                            <tr style={{ borderBottom: '2px solid #eee', backgroundColor: 'rgba(0,0,0,0.02)' }}>
                                                <th style={{ textAlign: 'left', padding: '12px 8px', fontWeight: '600' }}>Member</th>
                                                <th style={{ textAlign: 'right', padding: '12px 8px', fontWeight: '600' }}>Advance Given</th>
                                                <th style={{ textAlign: 'right', padding: '12px 8px', fontWeight: '600' }}>Claims Received</th>
                                                <th style={{ textAlign: 'right', padding: '12px 8px', fontWeight: '600' }}>Pending</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {pendingFieldData.pending.map((member, idx) => (
                                                <tr key={idx} style={{ borderBottom: '1px solid #f5f5f5' }}>
                                                    <td style={{ padding: '12px 8px', fontWeight: '500' }}>{member.name}</td>
                                                    <td style={{ padding: '12px 8px', textAlign: 'right', color: 'var(--color-primary)' }}>{formatCurrency(member.advance)}</td>
                                                    <td style={{ padding: '12px 8px', textAlign: 'right', color: 'var(--color-success)' }}>{formatCurrency(member.claims)}</td>
                                                    <td style={{
                                                        padding: '12px 8px', textAlign: 'right', fontWeight: '700',
                                                        color: 'var(--color-danger)',
                                                        backgroundColor: 'rgba(239, 68, 68, 0.05)',
                                                        borderRadius: '4px'
                                                    }}>{formatCurrency(member.pending)}</td>
                                                </tr>
                                            ))}
                                            {pendingFieldData.pending.length === 0 && (
                                                <tr><td colSpan={4} style={{ padding: '24px', textAlign: 'center', color: '#999' }}>No pending claims found.</td></tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                                <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '2px solid #eee', display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', fontSize: '14px' }}>
                                    <span>Total Pending</span>
                                    <span style={{ color: 'var(--color-danger)' }}>{formatCurrency(pendingFieldData.totalPending)}</span>
                                </div>
                            </div>

                            {/* Section 2: Members with Exceed Claims */}
                            {pendingFieldData.exceed.length > 0 && (
                                <div style={{ backgroundColor: 'var(--glass-bg)', padding: '16px', borderRadius: '12px', border: '1px solid rgba(124, 58, 237, 0.2)' }}>
                                    <h4 style={{ marginBottom: '16px', color: '#7C3AED', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <ArrowUpRight size={16} /> Members with Exceed Claims
                                    </h4>
                                    <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
                                        <table style={{ width: '100%', fontSize: '13px', borderCollapse: 'collapse' }}>
                                            <thead>
                                                <tr style={{ borderBottom: '2px solid #eee', backgroundColor: 'rgba(124, 58, 237, 0.03)' }}>
                                                    <th style={{ textAlign: 'left', padding: '12px 8px', fontWeight: '600' }}>Member</th>
                                                    <th style={{ textAlign: 'right', padding: '12px 8px', fontWeight: '600' }}>Advance Given</th>
                                                    <th style={{ textAlign: 'right', padding: '12px 8px', fontWeight: '600' }}>Claims Received</th>
                                                    <th style={{ textAlign: 'right', padding: '12px 8px', fontWeight: '600' }}>Exceed Claim</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {pendingFieldData.exceed.map((member, idx) => (
                                                    <tr key={idx} style={{ borderBottom: '1px solid #f5f5f5' }}>
                                                        <td style={{ padding: '12px 8px', fontWeight: '500' }}>{member.name}</td>
                                                        <td style={{ padding: '12px 8px', textAlign: 'right', color: 'var(--color-primary)' }}>{formatCurrency(member.advance)}</td>
                                                        <td style={{ padding: '12px 8px', textAlign: 'right', color: 'var(--color-success)' }}>{formatCurrency(member.claims)}</td>
                                                        <td style={{
                                                            padding: '12px 8px', textAlign: 'right', fontWeight: '700',
                                                            color: '#7C3AED',
                                                            backgroundColor: 'rgba(124, 58, 237, 0.05)',
                                                            borderRadius: '4px'
                                                        }}>{formatCurrency(-member.exceed)}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                    <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '2px solid #eee', display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', fontSize: '14px' }}>
                                        <span>Total Exceed Claim</span>
                                        <span style={{ color: '#7C3AED' }}>{formatCurrency(-pendingFieldData.totalExceed)}</span>
                                    </div>
                                </div>
                            )}

                            {/* Grand Total */}
                            <div style={{
                                backgroundColor: 'rgba(0,0,0,0.03)', padding: '16px', borderRadius: '12px',
                                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                fontWeight: 'bold', fontSize: '16px', border: '2px solid #eee'
                            }}>
                                <span>Grand Total</span>
                                <span style={{ color: pendingFieldData.grandTotal >= 0 ? 'var(--color-danger)' : '#7C3AED' }}>
                                    {formatCurrency(pendingFieldData.grandTotal)}
                                </span>
                            </div>
                        </div>
                    ) : (
                        /* Other modals: Original two-column layout */
                        <>
                            {/* Filters & Actions */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'end', flexWrap: 'wrap', gap: '12px' }}>
                                <div style={{ display: 'flex', gap: '12px' }}>
                                    <Input
                                        label="Start Date"
                                        type="date"
                                        value={dateRange.start}
                                        onChange={e => setDateRange({ ...dateRange, start: e.target.value })}
                                    />
                                    <Input
                                        label="End Date"
                                        type="date"
                                        value={dateRange.end}
                                        onChange={e => setDateRange({ ...dateRange, end: e.target.value })}
                                    />
                                </div>
                                <Button onClick={handleExport} icon={Download} variant="primary">Export to Excel</Button>
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: labels.right ? '1fr 1fr' : '1fr', gap: '24px' }}>

                                {/* Left Column */}
                                <div style={{ backgroundColor: 'var(--glass-bg)', padding: '16px', borderRadius: '12px', border: '1px solid var(--glass-border)' }}>
                                    <h4 style={{ marginBottom: '12px', color: 'var(--color-success)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <ArrowDownLeft size={16} /> {labels.left}
                                    </h4>
                                    <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
                                        <table style={{ width: '100%', fontSize: '13px', borderCollapse: 'collapse' }}>
                                            <thead>
                                                <tr style={{ borderBottom: '1px solid #eee' }}>
                                                    <th style={{ textAlign: 'left', padding: '8px' }}>Date</th>
                                                    <th style={{ textAlign: 'left', padding: '8px' }}>Name/Source</th>
                                                    <th style={{ textAlign: 'right', padding: '8px' }}>Amount</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {leftList.map((item, idx) => (
                                                    <tr key={idx} style={{ borderBottom: '1px solid #f9f9f9' }}>
                                                        <td style={{ padding: '8px' }}>{toDisplayDate(item.date)}</td>
                                                        <td style={{ padding: '8px', color: '#666' }}>{item.source || item.member}</td>
                                                        <td style={{ padding: '8px', textAlign: 'right', fontWeight: '500' }}>{formatCurrency(parseAmount(item.amount))}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                    <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '2px solid #eee', display: 'flex', justifyContent: 'space-between', fontWeight: 'bold' }}>
                                        <span>Total</span>
                                        <span>{formatCurrency(leftList.reduce((sum, i) => sum + parseAmount(i.amount), 0))}</span>
                                    </div>
                                </div>

                                {/* Right Column */}
                                {labels.right && (
                                    <div style={{ backgroundColor: 'var(--glass-bg)', padding: '16px', borderRadius: '12px', border: '1px solid var(--glass-border)' }}>
                                        <h4 style={{ marginBottom: '12px', color: 'var(--color-warning)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                            <ArrowUpRight size={16} /> {labels.right}
                                        </h4>
                                        <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
                                            <table style={{ width: '100%', fontSize: '13px', borderCollapse: 'collapse' }}>
                                                <thead>
                                                    <tr style={{ borderBottom: '1px solid #eee' }}>
                                                        <th style={{ textAlign: 'left', padding: '8px' }}>Date</th>
                                                        <th style={{ textAlign: 'left', padding: '8px' }}>Member</th>
                                                        <th style={{ textAlign: 'left', padding: '8px' }}>Details</th>
                                                        <th style={{ textAlign: 'right', padding: '8px' }}>Amount</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {rightList.map((item, idx) => (
                                                        <tr key={idx} style={{ borderBottom: '1px solid #f9f9f9' }}>
                                                            <td style={{ padding: '8px' }}>{toDisplayDate((activeModal === 'pmBalance' || activeModal === 'claimsInHand') ? (item.submittedDate || item.date) : item.date)}</td>
                                                            <td style={{ padding: '8px', color: '#666' }}>{item.member}</td>
                                                            <td style={{ padding: '8px', color: '#999', fontSize: '12px' }}>{item.details || '-'}</td>
                                                            <td style={{ padding: '8px', textAlign: 'right', fontWeight: '500' }}>{formatCurrency(parseAmount(item.amount))}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                        <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '2px solid #eee', display: 'flex', justifyContent: 'space-between', fontWeight: 'bold' }}>
                                            <span>Total</span>
                                            <span>{formatCurrency(rightList.reduce((sum, i) => sum + parseAmount(i.amount), 0))}</span>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </>
                    )}
                </div>
            </Modal>
        </div>
    );
};

export default Dashboard;
