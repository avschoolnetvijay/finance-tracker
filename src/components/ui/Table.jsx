import React, { useState, useEffect } from 'react';
import { Search, ChevronLeft, ChevronRight, Filter, ChevronUp, ChevronDown } from 'lucide-react';

const Table = ({ data = [], columns = [], placeholder = "No data found", filterField = "name", uniqueKey = null }) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [currentPage, setCurrentPage] = useState(1);
    const [sortConfig, setSortConfig] = useState({ key: null, direction: 'ascending' });
    const [showFilters, setShowFilters] = useState(false);
    const [filters, setFilters] = useState({ startDate: '', endDate: '', minAmount: '', maxAmount: '', entity: '', status: '' });
    const itemsPerPage = 8;
    const isMobile = window.innerWidth <= 768;

    // Reset page to 1 when filters or search change
    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, filters]);

    // Deduplicate Data if uniqueKey is provided
    const uniqueData = React.useMemo(() => {
        if (!uniqueKey) return data;
        const seen = new Set();
        return data.filter(item => {
            const val = item[uniqueKey];
            if (val !== undefined && val !== null && !seen.has(val)) {
                seen.add(val);
                return true;
            }
            return false;
        });
    }, [data, uniqueKey]);

    // Extract Unique Entities for Dropdown
    const uniqueEntities = React.useMemo(() => {
        const entities = new Set();
        uniqueData.forEach(item => {
            const name = item.member || item.source;
            if (name) entities.add(name);
        });
        return Array.from(entities).sort();
    }, [uniqueData]);

    const hasStatusField = React.useMemo(() => {
        return uniqueData.some(item => 'submittedToPm' in item);
    }, [uniqueData]);

    // Enhanced Filter Logic
    const filteredData = uniqueData.filter(item => {
        // 1. Text Search across ALL values
        if (searchTerm) {
            const searchLower = searchTerm.toLowerCase();
            const matchesSearch = Object.values(item).some(val => 
                val !== null && val !== undefined && String(val).toLowerCase().includes(searchLower)
            );
            if (!matchesSearch) return false;
        }

        // 2. Date Range
        if (filters.startDate && item.date) {
            // Compare ISO strings or date objects
            if (new Date(item.date) < new Date(filters.startDate)) return false;
        }
        if (filters.endDate && item.date) {
            if (new Date(item.date) > new Date(filters.endDate)) return false;
        }

        // 3. Amount Range
        if (filters.minAmount && item.amount !== undefined) {
            const amt = parseFloat(String(item.amount).replace(/,/g, ''));
            if (!isNaN(amt) && amt < parseFloat(filters.minAmount)) return false;
        }
        if (filters.maxAmount && item.amount !== undefined) {
            const amt = parseFloat(String(item.amount).replace(/,/g, ''));
            if (!isNaN(amt) && amt > parseFloat(filters.maxAmount)) return false;
        }

        // 4. Entity (Member/Source)
        if (filters.entity) {
            const entityName = item.member || item.source;
            if (!entityName || String(entityName).toLowerCase() !== String(filters.entity).toLowerCase()) {
                return false;
            }
        }

        // 5. Status
        if (filters.status) {
            if (filters.status === 'pending' && item.submittedToPm === true) return false;
            if (filters.status === 'settled' && !item.submittedToPm) return false;
        }

        return true;
    });

    // Sort
    const sortedData = [...filteredData];
    if (sortConfig.key) {
        sortedData.sort((a, b) => {
            const aVal = a[sortConfig.key];
            const bVal = b[sortConfig.key];

            if (aVal < bVal) {
                return sortConfig.direction === 'ascending' ? -1 : 1;
            }
            if (aVal > bVal) {
                return sortConfig.direction === 'ascending' ? 1 : -1;
            }
            return 0;
        });
    }

    // Paginate
    const totalPages = Math.max(1, Math.ceil(sortedData.length / itemsPerPage));
    const safeCurrentPage = Math.min(currentPage, totalPages);
    const startIndex = (safeCurrentPage - 1) * itemsPerPage;
    const currentData = sortedData.slice(startIndex, startIndex + itemsPerPage);

    const requestSort = (key) => {
        let direction = 'ascending';
        if (sortConfig.key === key && sortConfig.direction === 'ascending') {
            direction = 'descending';
        }
        setSortConfig({ key, direction });
    };

    const inputStyle = {
        padding: '8px',
        borderRadius: 'var(--radius-sm)',
        border: '1px solid var(--glass-border)',
        backgroundColor: 'rgba(255,255,255,0.7)',
        outline: 'none',
        fontSize: '13px',
        width: '100%'
    };

    return (
        <div className="glass-card" style={{ padding: isMobile ? '16px' : '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>

            {/* Table Actions */}
            <div style={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', justifyContent: 'space-between', alignItems: isMobile ? 'stretch' : 'center', gap: '12px' }}>
                <div style={{ position: 'relative', width: isMobile ? '100%' : '300px' }}>
                    <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                    <input
                        type="text"
                        placeholder="Search records..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        style={{
                            width: '100%', padding: '10px 10px 10px 40px',
                            borderRadius: 'var(--radius-sm)', border: '1px solid var(--glass-border)',
                            backgroundColor: 'rgba(255,255,255,0.5)', outline: 'none',
                            fontSize: '14px'
                        }}
                    />
                </div>
                <div style={{ display: 'flex', gap: '8px', justifyContent: isMobile ? 'flex-end' : 'auto' }}>
                    <button 
                        onClick={() => setShowFilters(!showFilters)}
                        style={{ 
                            padding: '8px 12px', display: 'flex', alignItems: 'center', gap: '6px', 
                            borderRadius: 'var(--radius-sm)', 
                            border: showFilters ? '1px solid var(--color-primary)' : '1px solid var(--glass-border)', 
                            background: showFilters ? 'rgba(37, 99, 235, 0.05)' : 'var(--bg-surface)',
                            color: showFilters ? 'var(--color-primary)' : 'var(--text-main)',
                            fontWeight: showFilters ? '600' : '400',
                            transition: 'all 0.2s',
                            cursor: 'pointer'
                        }}
                    >
                        <Filter size={16} /> Filters {Object.values(filters).some(x => x !== '') && <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--color-primary)' }} />}
                    </button>
                    {(Object.values(filters).some(x => x !== '') || searchTerm) && (
                        <button 
                            onClick={() => {
                                setFilters({ startDate: '', endDate: '', minAmount: '', maxAmount: '', entity: '', status: '' });
                                setSearchTerm('');
                            }}
                            style={{ padding: '8px', background: 'transparent', border: 'none', color: 'var(--color-danger)', cursor: 'pointer', fontSize: '13px' }}
                        >
                            Clear
                        </button>
                    )}
                </div>
            </div>

            {/* Advanced Filters Panel */}
            {showFilters && (
                <div style={{ 
                    padding: '16px', 
                    background: 'rgba(0,0,0,0.02)', 
                    border: '1px solid var(--glass-border)', 
                    borderRadius: 'var(--radius-sm)',
                    display: 'grid',
                    gridTemplateColumns: isMobile ? '1fr' : 'repeat(auto-fit, minmax(200px, 1fr))',
                    gap: '16px',
                    animation: 'slideUp 0.2s'
                }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '500', color: 'var(--text-muted)' }}>Date Range Start</label>
                        <input type="date" value={filters.startDate} onChange={e => setFilters({...filters, startDate: e.target.value})} style={inputStyle} />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '500', color: 'var(--text-muted)' }}>Date Range End</label>
                        <input type="date" value={filters.endDate} onChange={e => setFilters({...filters, endDate: e.target.value})} style={inputStyle} />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '500', color: 'var(--text-muted)' }}>Min Amount (₹)</label>
                        <input type="number" placeholder="0" value={filters.minAmount} onChange={e => setFilters({...filters, minAmount: e.target.value})} style={inputStyle} />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '500', color: 'var(--text-muted)' }}>Max Amount (₹)</label>
                        <input type="number" placeholder="Any" value={filters.maxAmount} onChange={e => setFilters({...filters, maxAmount: e.target.value})} style={inputStyle} />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '500', color: 'var(--text-muted)' }}>Member / Source</label>
                        <select value={filters.entity} onChange={e => setFilters({...filters, entity: e.target.value})} style={inputStyle}>
                            <option value="">All</option>
                            {uniqueEntities.map(ent => (
                                <option key={ent} value={ent}>{ent}</option>
                            ))}
                        </select>
                    </div>
                    {hasStatusField && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            <label style={{ fontSize: '12px', fontWeight: '500', color: 'var(--text-muted)' }}>Status</label>
                            <select value={filters.status} onChange={e => setFilters({...filters, status: e.target.value})} style={inputStyle}>
                                <option value="">All Claims</option>
                                <option value="pending">Pending Only</option>
                                <option value="settled">Settled Only</option>
                            </select>
                        </div>
                    )}
                </div>
            )}

            {/* Table */}
            <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '600px' }}>
                    <thead>
                        <tr style={{ borderBottom: '1px solid var(--glass-border)', textAlign: 'left' }}>
                            {columns.map((col, idx) => (
                                <th
                                    key={idx}
                                    onClick={() => col.accessor && requestSort(col.accessor)}
                                    style={{
                                        padding: '12px',
                                        color: 'var(--text-muted)',
                                        fontWeight: '500',
                                        fontSize: '13px',
                                        cursor: col.accessor ? 'pointer' : 'default',
                                        userSelect: 'none',
                                        whiteSpace: 'nowrap'
                                    }}
                                >
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                        {col.header}
                                        {sortConfig.key === col.accessor && (
                                            sortConfig.direction === 'ascending' ? <ChevronUp size={14} /> : <ChevronDown size={14} />
                                        )}
                                    </div>
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {currentData.length > 0 ? (
                            currentData.map((row, rIdx) => (
                                <tr key={row.id !== undefined && row.id !== null ? row.id : rIdx} style={{ borderBottom: '1px solid rgba(0,0,0,0.02)', transition: 'background-color 0.2s' }}>
                                    {columns.map((col, cIdx) => (
                                        <td key={cIdx} style={{ padding: '16px 12px', fontSize: '14px', color: 'var(--text-main)', whiteSpace: 'nowrap' }}>
                                            {col.render ? col.render(row) : row[col.accessor]}
                                        </td>
                                    ))}
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan={columns.length} style={{ padding: '32px', textAlign: 'center', color: 'var(--text-muted)' }}>
                                    {placeholder}
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
                <div style={{ display: 'flex', justifyContent: isMobile ? 'space-between' : 'flex-end', alignItems: 'center', gap: '12px', marginTop: '8px' }}>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Page {safeCurrentPage} of {totalPages}</span>
                    <div style={{ display: 'flex', gap: '4px' }}>
                        <button
                            disabled={safeCurrentPage === 1}
                            onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                            style={{ padding: '8px', borderRadius: '4px', opacity: safeCurrentPage === 1 ? 0.5 : 1, minWidth: '36px', minHeight: '36px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-surface)', border: '1px solid var(--glass-border)' }}
                        >
                            <ChevronLeft size={18} />
                        </button>
                        <button
                            disabled={safeCurrentPage === totalPages}
                            onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                            style={{ padding: '8px', borderRadius: '4px', opacity: safeCurrentPage === totalPages ? 0.5 : 1, minWidth: '36px', minHeight: '36px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-surface)', border: '1px solid var(--glass-border)' }}
                        >
                            <ChevronRight size={18} />
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Table;
