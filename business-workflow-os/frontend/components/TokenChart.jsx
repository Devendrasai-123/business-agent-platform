'use client';

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { tokenSeries } from '../lib/mock';

// Minimal token-usage chart: single blue line, near-invisible gridlines.
export default function TokenChart({ runCount }) {
    const data = tokenSeries(runCount);
    return (
        <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                    <defs>
                        <linearGradient id="tokenFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#3B82F6" stopOpacity={0.18} />
                            <stop offset="100%" stopColor="#3B82F6" stopOpacity={0} />
                        </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#ECECEF" strokeDasharray="0" vertical={false} />
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#9B9BA3' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: '#9B9BA3' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                    <Tooltip
                        cursor={{ stroke: '#E5E5E8' }}
                        contentStyle={{
                            background: '#FFFFFF',
                            border: '1px solid #ECECEF',
                            borderRadius: 8,
                            fontSize: 12,
                            color: '#111113',
                        }}
                        labelStyle={{ color: '#6B6B72' }}
                        formatter={(value) => [`${Number(value).toLocaleString()} tokens`, 'Usage']}
                    />
                    <Area type="monotone" dataKey="tokens" stroke="#3B82F6" strokeWidth={2} fill="url(#tokenFill)" />
                </AreaChart>
            </ResponsiveContainer>
        </div>
    );
}
