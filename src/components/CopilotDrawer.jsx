import React, { useState, useRef, useEffect } from 'react';
import { Bot, X, Send, Sparkles, Zap, RefreshCw } from 'lucide-react';

const QUICK_COMMANDS = [
  'What should I do today?',
  'Scan Lyon for boho boutiques',
  'Launch pitch swarm France',
  'Find missing emails',
  'Curate a lighting B2B selection',
  'Shipping & HS codes to Europe',
  'Open Billing / New Proforma',
];

export default function CopilotDrawer({
  open,
  onClose,
  apiBase,
  dashboardContext,
  onExecuteAction,
}) {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text:
        `Salam Hassan! I'm your **Atlas Copilot AI Manager**.\n\n` +
        `I can answer questions about European B2B sales, shipping/HS codes, or **control the entire dashboard for you**—try asking me to scan a city, filter prospects, launch a Pitch Swarm, curate a craft bundle, or open Billing.`,
      actions: [
        { type: 'run_scan', city: 'Paris', nicheId: 'concept', label: '🎯 Scan Paris Boutiques' },
        { type: 'launch_pitch_swarm', country: 'France', label: '⚡ Pitch Swarm France' },
        { type: 'open_catalogue', category: 'Lighting & Pendants', autoSelectCount: 6, label: '📦 Curate 6 Lighting Pieces' },
      ],
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  if (!open) return null;

  const sendMessage = async (textOverride = null) => {
    const text = (textOverride ?? input).trim();
    if (!text || loading) return;

    setMessages((prev) => [...prev, { role: 'user', text }]);
    if (!textOverride) setInput('');
    setLoading(true);

    try {
      const resp = await fetch(`${apiBase}/api/copilot/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, context: dashboardContext }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.detail || 'Copilot error');

      const actions = data.actions || [];
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: data.reply || 'Done!', actions },
      ]);

      // Automatically orchestrate primary single action immediately!
      if (actions.length === 1 && actions[0].type !== 'open_url') {
        onExecuteAction(actions[0]);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: `Copilot connection note (${err.message}). Try refreshing or clicking a quick command below.`,
          actions: [],
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="no-print"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1100,
        background: 'rgba(4, 7, 13, 0.55)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        justifyContent: 'flex-end',
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 440,
          height: '100%',
          background: 'var(--bg-elevated)',
          borderLeft: '1px solid var(--border-gold)',
          boxShadow: '-12px 0 40px rgba(0, 0, 0, 0.55)',
          display: 'flex',
          flexDirection: 'column',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div
          style={{
            padding: '16px 18px',
            borderBottom: '1px solid var(--border-glass)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            background: 'linear-gradient(135deg, rgba(230,161,92,0.16), rgba(16,185,129,0.08))',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: 'linear-gradient(135deg, #e6a15c, #10b981)',
                color: '#070a12',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              <Bot size={20} />
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: '0.96rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                Atlas Copilot Manager <span className="badge badge-emerald" style={{ fontSize: '0.6rem' }}>LIVE</span>
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                {dashboardContext.totalProspects} EU Leads · {dashboardContext.catalogueCount} Crafts · Full Control
              </div>
            </div>
          </div>
          <button className="btn-ghost" onClick={onClose}><X size={18} /></button>
        </div>

        {/* Quick Command Pills */}
        <div
          style={{
            padding: '10px 14px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            gap: 6,
            overflowX: 'auto',
          }}
        >
          {QUICK_COMMANDS.map((cmd) => (
            <button
              key={cmd}
              onClick={() => sendMessage(cmd)}
              style={{
                padding: '5px 10px',
                borderRadius: 999,
                border: '1px solid var(--border-glass)',
                background: 'rgba(230,161,92,0.08)',
                color: 'var(--gold-light)',
                fontSize: '0.72rem',
                fontWeight: 600,
                whiteSpace: 'nowrap',
                cursor: 'pointer',
              }}
            >
              {cmd}
            </button>
          ))}
        </div>

        {/* Chat Messages */}
        <div style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {messages.map((m, idx) => (
            <div
              key={idx}
              style={{
                alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                maxWidth: '92%',
                padding: '11px 14px',
                borderRadius: 13,
                background:
                  m.role === 'user'
                    ? 'linear-gradient(135deg, rgba(230,161,92,0.28), rgba(230,161,92,0.14))'
                    : 'var(--card-bg)',
                border:
                  m.role === 'user'
                    ? '1px solid var(--border-gold)'
                    : '1px solid var(--border-subtle)',
                fontSize: '0.84rem',
                lineHeight: 1.55,
                whiteSpace: 'pre-wrap',
              }}
            >
              <div>{m.text}</div>
              {m.actions && m.actions.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                  {m.actions.map((act, aIdx) => (
                    <button
                      key={aIdx}
                      className="btn-secondary"
                      style={{ padding: '5px 10px', fontSize: '0.73rem', borderColor: 'var(--gold)', color: 'var(--gold-light)' }}
                      onClick={() => onExecuteAction(act)}
                    >
                      <Zap size={12} /> {act.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
          {loading && (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              <RefreshCw size={14} className="spin" /> Copilot orchestrating...
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          style={{
            padding: 14,
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            gap: 8,
            background: 'var(--card-bg-strong)',
          }}
        >
          <input
            type="text"
            className="input-dark"
            style={{ flex: 1 }}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask or command (e.g. 'Scan Berlin ceramics')..."
          />
          <button type="submit" className="btn-primary" disabled={loading || !input.trim()} style={{ padding: '9px 14px' }}>
            {loading ? <Sparkles size={15} className="spin" /> : <Send size={15} />}
          </button>
        </form>
      </div>
    </div>
  );
}
