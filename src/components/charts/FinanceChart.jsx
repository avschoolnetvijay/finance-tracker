import React, { useMemo, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

const FinanceChart = ({ data }) => {
    // The Dashboard doesn't pass 'data' in the ideal format right out of the box for grouped charts if it's timeline based.
    // wait, looking at the code I updated earlier:
    // <FinanceChart data={[ { name: 'Adv Rec', value: ... } ]} />

    // So `data` looks like [{name, value}]

    // Custom formatted ToolTip
    const formatCurrency = (val) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(val);

    return (
        <div style={{ width: '100%', height: '100%', minHeight: '300px' }}>
            <ResponsiveContainer width="100%" height="100%">
                <BarChart
                    data={data}
                    margin={{
                        top: 20,
                        right: 30,
                        left: 20,
                        bottom: 40, // More bottom margin for labels
                    }}
                >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(0,0,0,0.1)" />
                    <XAxis
                        dataKey="name"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: 'var(--text-main)', fontSize: 13, fontWeight: 500 }}
                    />
                    <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: 'var(--text-muted)', fontSize: 12 }}
                        tickFormatter={(value) => '₹' + (value / 100000).toLocaleString('en-IN') + 'L'}
                    />
                    <Tooltip
                        cursor={{ fill: 'rgba(0,0,0,0.03)' }}
                        contentStyle={{ borderRadius: '8px', border: '1px solid var(--glass-border)', backgroundColor: 'var(--bg-surface)' }}
                        formatter={(value) => formatCurrency(value)}
                    />
                    <Bar
                        dataKey="value"
                        name="Amount"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={80}
                        label={{ position: 'top', formatter: (v) => formatCurrency(v), fill: 'var(--text-main)', fontSize: 12, fontWeight: 600 }}
                    />
                </BarChart>
            </ResponsiveContainer>
        </div>
    );
};

export default FinanceChart;
