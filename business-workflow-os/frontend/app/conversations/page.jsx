'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ExternalLink, Send } from 'lucide-react';
import { CONVERSATIONS, getConversation } from '../../lib/mock';
import { formatDateTime } from '../../lib/format';
import AgentIcon from '../../components/AgentIcon';
import IntegrationIcon from '../../components/IntegrationIcon';

export default function ConversationsPage() {
    const [activeId, setActiveId] = useState(CONVERSATIONS[0].id);
    const [extra, setExtra] = useState({});
    const conversation = getConversation(activeId);
    const messages = [...conversation.messages, ...(extra[activeId] || [])];

    const sendReply = (text) => {
        const trimmed = text.trim();
        if (!trimmed) return;
        setExtra((prev) => ({
            ...prev,
            [activeId]: [
                ...(prev[activeId] || []),
                { id: `reply-${Date.now()}`, from: 'agent', agentId: 'intake', text: trimmed, ts: new Date().toISOString() },
            ],
        }));
    };

    return (
        <div className="mx-auto max-w-5xl">
            <div className="mb-6">
                <h1 className="text-2xl font-semibold tracking-tight text-ink">Conversations</h1>
                <p className="mt-1 text-sm text-muted">Where the Intake agent talks to customers across WhatsApp and Gmail.</p>
            </div>

            <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
                {/* Conversation list */}
                <section className="overflow-hidden rounded-lg border border-line bg-surface">
                    <div className="divide-y divide-line">
                        {CONVERSATIONS.map((conv) => {
                            const active = conv.id === activeId;
                            return (
                                <button
                                    key={conv.id}
                                    type="button"
                                    onClick={() => setActiveId(conv.id)}
                                    className={`flex w-full items-start gap-3 px-4 py-3 text-left transition ${
                                        active ? 'bg-accent-soft' : 'hover:bg-canvas'
                                    }`}
                                >
                                    <IntegrationIcon id={conv.channel} className="mt-0.5 h-4 w-4 shrink-0" />
                                    <span className="min-w-0 flex-1">
                                        <span className="flex items-center justify-between gap-2">
                                            <span className={`text-sm font-medium ${active ? 'text-accent-dark' : 'text-ink'}`}>{conv.name}</span>
                                            {conv.unread > 0 && <span className="h-2 w-2 shrink-0 rounded-full bg-accent" />}
                                        </span>
                                        <span className="mt-0.5 block truncate text-xs text-muted">{conv.lastMessage}</span>
                                        <span className="mt-1 block text-[11px] text-faint">{formatDateTime(conv.updatedAt)}</span>
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </section>

                {/* Thread */}
                <section className="flex min-h-[28rem] flex-col overflow-hidden rounded-lg border border-line bg-surface">
                    <header className="flex items-center justify-between gap-2 border-b border-line px-5 py-3">
                        <div className="flex items-center gap-3">
                            <IntegrationIcon id={conversation.channel} className="h-4 w-4" />
                            <div>
                                <h2 className="text-sm font-semibold text-ink">{conversation.name}</h2>
                                <p className="text-[11px] text-faint">{conversation.contact}</p>
                            </div>
                        </div>
                        <Link
                            href="/trigger"
                            className="flex items-center gap-1.5 rounded-md border border-line px-2.5 py-1.5 text-xs font-medium text-muted transition hover:border-accent hover:text-accent-dark"
                        >
                            New workflow <ArrowRight className="h-3 w-3" />
                        </Link>
                    </header>

                    <div className="flex-1 space-y-3 overflow-y-auto bg-canvas/50 px-5 py-4">
                        {messages.map((msg) => {
                            if (msg.from === 'system') {
                                return (
                                    <div key={msg.id} className="flex items-center justify-center gap-1.5 text-[11px] text-faint">
                                        <span className="text-warning-dark">●</span> {msg.text}
                                    </div>
                                );
                            }
                            const isCustomer = msg.from === 'customer';
                            return (
                                <div key={msg.id} className={`flex ${isCustomer ? 'justify-start' : 'justify-end'}`}>
                                    <div
                                        className={`max-w-[75%] rounded-lg border px-3 py-2 ${
                                            isCustomer ? 'border-line bg-surface' : 'border-accent/30 bg-accent-soft'
                                        }`}
                                    >
                                        {!isCustomer && (
                                            <div className="mb-1 flex items-center gap-1.5">
                                                <AgentIcon agentId={msg.agentId || 'intake'} className="h-3 w-3 text-accent-dark" />
                                                <span className="text-[10px] font-medium uppercase tracking-wide text-accent-dark">Intake agent</span>
                                            </div>
                                        )}
                                        <p className="text-sm leading-relaxed text-body">{msg.text}</p>
                                        <p className="mt-1 text-right text-[10px] text-faint">{formatDateTime(msg.ts)}</p>
                                    </div>
                                </div>
                            );
                        })}
                        {conversation.linkedWorkflowId && (
                            <Link
                                href={`/status/${conversation.linkedWorkflowId}`}
                                className="flex items-center justify-center gap-1.5 text-[11px] font-medium text-accent-dark hover:underline"
                            >
                                Linked workflow run <ExternalLink className="h-3 w-3" />
                            </Link>
                        )}
                    </div>

                    <footer className="flex items-center gap-2 border-t border-line px-4 py-3">
                        <input
                            type="text"
                            placeholder="Reply as the Intake agent…"
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    sendReply(e.target.value);
                                    e.target.value = '';
                                }
                            }}
                            className="flex-1 rounded-md border border-line bg-canvas px-3 py-2 text-sm text-ink outline-none placeholder:text-faint focus:border-accent"
                        />
                        <button
                            type="button"
                            onClick={(e) => {
                                const input = e.currentTarget.previousElementSibling;
                                sendReply(input.value);
                                input.value = '';
                            }}
                            className="flex h-9 w-9 items-center justify-center rounded-md bg-accent text-white transition hover:bg-accent-dark"
                        >
                            <Send className="h-4 w-4" />
                        </button>
                    </footer>
                </section>
            </div>
        </div>
    );
}
