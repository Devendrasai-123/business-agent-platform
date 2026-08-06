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
                            <stop offset="0%" stopColor="#3B82F6" stopOpacity={0.28} />
                            <stop offset="100%" stopColor="#3B82F6" stopOpacity={0} />
                        </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#27272A" strokeDasharray="0" vertical={false} />
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#71717A' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: '#71717A' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                    <Tooltip
                        cursor={{ stroke: '#3F3F46' }}
                        contentStyle={{
                            background: '#111113',
                            border: '1px solid #27272A',
                            borderRadius: 10,
                            fontSize: 12,
                            color: '#FAFAFA',
                            boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
                        }}
                        labelStyle={{ color: '#A1A1AA' }}
                        formatter={(value) => [`${Number(value).toLocaleString()} tokens`, 'Usage']}
                    />
                    <Area type="monotone" dataKey="tokens" stroke="#3B82F6" strokeWidth={2} fill="url(#tokenFill)" dot={false} activeDot={{ r: 4, fill: '#60A5FA', stroke: '#09090B' }} />
                </AreaChart>
            </ResponsiveContainer>
        </div>
    );
}
