import React from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';

const FinanceChart = ({ data, onClick }) => {
    return (
        <div style={{ width: '100%', height: '100%' }}>
            <ResponsiveContainer width="100%" height="100%">
                <LineChart
                    data={data}
                    onClick={(e) => {
                        if (onClick && e && e.activePayload && e.activePayload[0]) {
                            onClick(e.activePayload[0].payload);
                        }
                    }}
                    margin={{
                        top: 10,
                        right: 10,
                        left: 0,
                        bottom: 0,
                    }}
                    style={{ cursor: 'pointer' }}
                >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(0,0,0,0.1)" />
                    <XAxis dataKey="name" tick={{ fill: 'var(--text-muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
                    <Tooltip
                        contentStyle={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--glass-border)', borderRadius: '8px' }}
                        itemStyle={{ fontSize: '13px' }}
                        cursor={{ stroke: 'var(--text-muted)', strokeWidth: 1, strokeDasharray: '4 4' }}
                    />
                    <Legend verticalAlign="top" height={36} iconType="circle" />
                    <Line
                        type="monotone"
                        dataKey="received"
                        name="Adv Received"
                        stroke="var(--color-primary)"
                        strokeWidth={3}
                        dot={{ r: 4 }}
                        activeDot={{ r: 6, onClick: (e, payload) => onClick && onClick(payload.payload) }}
                    />
                    <Line
                        type="monotone"
                        dataKey="distributed"
                        name="Adv Distributed"
                        stroke="var(--color-warning)"
                        strokeWidth={3}
                        dot={{ r: 4 }}
                        activeDot={{ r: 6, onClick: (e, payload) => onClick && onClick(payload.payload) }}
                    />
                    <Line
                        type="monotone"
                        dataKey="settled"
                        name="Claim Settled"
                        stroke="var(--color-success)"
                        strokeWidth={3}
                        dot={{ r: 4 }}
                        activeDot={{ r: 6, onClick: (e, payload) => onClick && onClick(payload.payload) }}
                    />
                </LineChart>
            </ResponsiveContainer>
        </div>
    );
};

export default FinanceChart;
