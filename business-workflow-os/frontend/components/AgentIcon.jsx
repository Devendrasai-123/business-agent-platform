'use client';

import { FileText, Inbox, Route, ShieldCheck, Split, Zap } from 'lucide-react';
import { getAgentStep } from '../lib/agents';

const ICONS = { Inbox, Route, Split, Zap, ShieldCheck, FileText };

export default function AgentIcon({ agentId, className = 'h-4 w-4' }) {
    const step = getAgentStep(agentId);
    const Icon = ICONS[step?.icon] || Inbox;
    return <Icon className={className} />;
}
