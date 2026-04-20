import React from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

const CashFlowChart = ({ data }) => {
    const formatCurrency = (val) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(val);

    const CustomTooltip = ({ active, payload, label }) => {
        if (!active || !payload) return null;
        return (
            <div style={{
                backgroundColor: 'var(--bg-surface, #fff)',
                border: '1px solid var(--glass-border, #eee)',
                borderRadius: '10px',
                padding: '12px 16px',
                boxShadow: '0 8px 24px rgba(0,0,0,0.12)'
            }}>
                <p style={{ fontWeight: '600', marginBottom: '8px', fontSize: '13px', color: 'var(--text-main, #333)' }}>{label}</p>
                {payload.map((entry, idx) => (
                    <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                        <div style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: entry.color }} />
                        <span style={{ fontSize: '12px', color: 'var(--text-muted, #888)' }}>{entry.name}:</span>
                        <span style={{ fontSize: '12px', fontWeight: '600', color: entry.color }}>{formatCurrency(entry.value)}</span>
                    </div>
                ))}
            </div>
        );
    };

    return (
        <div style={{ width: '100%', height: '100%', minHeight: '300px' }}>
            <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data} margin={{ top: 20, right: 30, left: 20, bottom: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(0,0,0,0.06)" />
                    <XAxis
                        dataKey="month"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: 'var(--text-muted, #888)', fontSize: 12, fontWeight: 500 }}
                    />
                    <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: 'var(--text-muted, #888)', fontSize: 11 }}
                        tickFormatter={(value) => '₹' + (value / 100000).toLocaleString('en-IN') + 'L'}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend
                        verticalAlign="top"
                        align="right"
                        iconType="circle"
                        wrapperStyle={{ fontSize: '12px', fontWeight: '500', paddingBottom: '8px' }}
                    />
                    <Line
                        type="monotone"
                        dataKey="received"
                        name="Adv Received"
                        stroke="#1e3a5f"
                        strokeWidth={3}
                        dot={{ r: 4, fill: '#1e3a5f', strokeWidth: 2, stroke: '#fff' }}
                        activeDot={{ r: 6, fill: '#1e3a5f', strokeWidth: 3, stroke: '#fff' }}
                    />
                    <Line
                        type="monotone"
                        dataKey="settled"
                        name="Claim Settled"
                        stroke="#22c55e"
                        strokeWidth={3}
                        dot={{ r: 4, fill: '#22c55e', strokeWidth: 2, stroke: '#fff' }}
                        activeDot={{ r: 6, fill: '#22c55e', strokeWidth: 3, stroke: '#fff' }}
                    />
                    <Line
                        type="monotone"
                        dataKey="distributed"
                        name="Adv Distributed"
                        stroke="#a3b8cc"
                        strokeWidth={2.5}
                        strokeDasharray="0"
                        dot={{ r: 3, fill: '#a3b8cc', strokeWidth: 2, stroke: '#fff' }}
                        activeDot={{ r: 5, fill: '#a3b8cc', strokeWidth: 3, stroke: '#fff' }}
                    />
                </LineChart>
            </ResponsiveContainer>
        </div>
    );
};

export default CashFlowChart;
