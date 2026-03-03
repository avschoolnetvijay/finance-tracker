import React, { useState } from 'react';
import { Search, ChevronLeft, ChevronRight, Filter, ChevronUp, ChevronDown } from 'lucide-react';

const Table = ({ data = [], columns = [], placeholder = "No data found", filterField = "name", uniqueKey = null }) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [currentPage, setCurrentPage] = useState(1);
    const [sortConfig, setSortConfig] = useState({ key: null, direction: 'ascending' });
    const itemsPerPage = 8;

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

    // Filter
    const filteredData = uniqueData.filter(item => {
        if (!searchTerm) return true;
        const value = item[filterField] ? String(item[filterField]).toLowerCase() : '';
        return value.includes(searchTerm.toLowerCase());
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
    const totalPages = Math.ceil(sortedData.length / itemsPerPage);
    const startIndex = (currentPage - 1) * itemsPerPage;
    const currentData = sortedData.slice(startIndex, startIndex + itemsPerPage);

    const requestSort = (key) => {
        let direction = 'ascending';
        if (sortConfig.key === key && sortConfig.direction === 'ascending') {
            direction = 'descending';
        }
        setSortConfig({ key, direction });
    };

    return (
        <div className="glass-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>

            {/* Table Actions */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ position: 'relative', width: '300px' }}>
                    <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                    <input
                        type="text"
                        placeholder="Search records..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        style={{
                            width: '100%', padding: '10px 10px 10px 40px',
                            borderRadius: 'var(--radius-sm)', border: '1px solid var(--glass-border)',
                            backgroundColor: 'rgba(255,255,255,0.5)', outline: 'none'
                        }}
                    />
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                    <button style={{ padding: '8px 12px', display: 'flex', alignItems: 'center', gap: '6px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--glass-border)', background: 'var(--bg-surface)' }}>
                        <Filter size={16} /> Filters
                    </button>
                </div>
            </div>

            {/* Table */}
            <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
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
                                        userSelect: 'none'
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
                                        <td key={cIdx} style={{ padding: '16px 12px', fontSize: '14px', color: 'var(--text-main)' }}>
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
                <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '12px', marginTop: '8px' }}>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Page {currentPage} of {totalPages}</span>
                    <div style={{ display: 'flex', gap: '4px' }}>
                        <button
                            disabled={currentPage === 1}
                            onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                            style={{ padding: '6px', borderRadius: '4px', opacity: currentPage === 1 ? 0.5 : 1 }}
                        >
                            <ChevronLeft size={18} />
                        </button>
                        <button
                            disabled={currentPage === totalPages}
                            onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                            style={{ padding: '6px', borderRadius: '4px', opacity: currentPage === totalPages ? 0.5 : 1 }}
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
