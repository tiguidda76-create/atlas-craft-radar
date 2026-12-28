import React, { useState, useEffect } from 'react';
import {
  Eye, RefreshCw, Flame, Globe, Smartphone, Laptop, Copy, Check,
  ExternalLink, Link2, Sparkles, Clock, Send, FileText, ShoppingBag
} from 'lucide-react';

const PUBLIC_CATALOGUE_BASE = 'https://marrakech-collective-catalogue.vercel.app';

const EVENT_LABELS = {
  page_view: { label: 'Opened Catalogue', badge: 'badge-sky' },
  category_view: { label: 'Browsed Category', badge: 'badge-muted' },
  item_zoom: { label: 'Zoomed Craft Piece', badge: 'badge-purple' },
  add_to_quote: { label: '🔥 Added to Quote Bag', badge: 'badge-gold' },
  quote_submit: { label: '🛍️ Submitted Quote Bag', badge: 'badge-emerald' },
  custom_quote_click: { label: '🔥 Custom B2B Quote Click', badge: 'badge-gold' },
  sample_box_click: { label: '📦 Legacy Box Click', badge: 'badge-gold' },
  whatsapp_click: { label: '🔥 Clicked WhatsApp', badge: 'badge-emerald' },
  email_click: { label: '🔥 Clicked Email Quote', badge: 'badge-emerald' },
};

function timeAgo(iso) {
  if (!iso) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export default function CatalogueVisitors({ apiBase, onOpenOutreach, onCreateProformaFromQuote, onRefreshParent }) {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState({
    configured: true,
    summary: { total_events: 0, unique_visitors: 0, named_boutiques: 0, hot_intent_clicks: 0, by_country: [], hot_leads: [] },
    quote_requests: [],
    events: [],
  });
  const [error, setError] = useState('');
  const [clientName, setClientName] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  const loadVisitors = async () => {
    setLoading(true);
    setError('');
    try {
      const resp = await fetch(`${apiBase}/api/visitors`);
      const json = await resp.json();
      if (!resp.ok) throw new Error(json.detail || 'Could not load visitor telemetry');
      setData(json);
      if (onRefreshParent) onRefreshParent();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVisitors();
  }, []);

  const trackedUrl = clientName.trim()
    ? `${PUBLIC_CATALOGUE_BASE}/?ref=${encodeURIComponent(clientName.trim())}`
    : PUBLIC_CATALOGUE_BASE;

  const copyTrackedUrl = () => {
    navigator.clipboard.writeText(trackedUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  };

  const { summary, events } = data;
  const quoteRequests = data.quote_requests || summary.quote_requests || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Header + Tracked Link Generator */}
      <div className="glass-card" style={{ padding: 22 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
              <span className="badge badge-emerald">LIVE VISITOR RADAR</span>
              <span className="badge badge-gold">GEO-IP + BUYER INTENT</span>
            </div>
            <h2 className="font-editorial" style={{ fontSize: '1.75rem', fontWeight: 700 }}>
              Who Visited Your Catalogue Website
            </h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.86rem', marginTop: 2, maxWidth: 740 }}>
              Every pitch you send automatically includes a tracked link (`?ref=BoutiqueName`) so you see the exact boutique,
              European city, device, and craft pieces they zoomed or added to their Quote Bag.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn-primary" disabled={loading} onClick={loadVisitors}>
              <RefreshCw size={15} className={loading ? 'spin' : ''} /> {loading ? 'Refreshing...' : 'Refresh Visitors'}
            </button>
            <a
              href={PUBLIC_CATALOGUE_BASE}
              target="_blank"
              rel="noreferrer"
              className="btn-secondary"
              style={{ textDecoration: 'none' }}
            >
              <ExternalLink size={15} /> Open Catalogue
            </a>
          </div>
        </div>

        {/* KPI Strip */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: 12, marginTop: 18 }}>
          {[
            { label: 'Total Visits / Actions', val: summary.total_events, sub: `${summary.unique_visitors} unique visitors`, icon: Eye, color: '#38bdf8' },
            { label: 'Named Boutiques Tracked', val: summary.named_boutiques, sub: 'Clicked your ?ref= pitch links', icon: Sparkles, color: '#e6a15c' },
            { label: 'High-Intent Actions 🔥', val: summary.hot_intent_clicks, sub: 'Quote Bag / WhatsApp / Email', icon: Flame, color: '#10b981' },
            { label: 'Countries Visiting', val: summary.by_country.length, sub: summary.by_country.slice(0, 3).map((c) => c.name).join(', ') || 'Waiting for visits', icon: Globe, color: '#c084fc' },
          ].map((k) => {
            const Icon = k.icon;
            return (
              <div key={k.label} className="glass-panel" style={{ padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>{k.label}</span>
                  <Icon size={15} color={k.color} />
                </div>
                <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>{k.val}</div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 3 }}>{k.sub}</div>
              </div>
            );
          })}
        </div>

        {/* Custom Tracked Link Generator */}
        <div className="glass-panel" style={{ marginTop: 16, padding: 14, display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', fontWeight: 700, color: 'var(--gold-light)' }}>
            <Link2 size={15} /> Create Tracked Link for Any Client:
          </div>
          <input
            type="text"
            className="input-dark"
            style={{ flex: '1 1 200px' }}
            value={clientName}
            onChange={(e) => setClientName(e.target.value)}
            placeholder="Type boutique name (e.g. Fleux Paris)..."
          />
          <code style={{ fontSize: '0.74rem', color: '#7dd3fc', background: 'rgba(56,189,248,0.08)', padding: '6px 10px', borderRadius: 8, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {trackedUrl}
          </code>
          <button className="btn-secondary" style={{ padding: '7px 13px' }} onClick={copyTrackedUrl}>
            {copiedLink ? <Check size={14} color="#10b981" /> : <Copy size={14} />}
            {copiedLink ? 'Copied!' : 'Copy Tracked Link'}
          </button>
        </div>

        {error && <div style={{ marginTop: 10, fontSize: '0.82rem', color: '#fca5a5' }}>{error}</div>}
      </div>

      {/* Incoming Quote Bags -> 1-Click Proforma Invoice */}
      {quoteRequests.length > 0 && (
        <div
          className="glass-card"
          style={{
            padding: 20,
            borderColor: 'rgba(16,185,129,0.5)',
            background: 'linear-gradient(135deg, rgba(16,185,129,0.12), rgba(13,18,30,0.92))',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#6ee7b7', display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShoppingBag size={18} /> Incoming Catalogue Quote Bags ({quoteRequests.length})
            </h3>
            <span className="badge badge-emerald">1-CLICK PROFORMA CONVERSION</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 12 }}>
            {quoteRequests.map((qr) => (
              <div key={qr.id} className="glass-panel" style={{ padding: 14, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 10 }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <strong style={{ fontSize: '0.92rem', color: 'var(--gold-light)' }}>
                      {qr.buyer_name || qr.visitor_ref || 'Catalogue Buyer'}
                    </strong>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{timeAgo(qr.timestamp)}</span>
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                    {qr.buyer_location || [qr.city, qr.country].filter(Boolean).join(', ') || 'Europe'} · {qr.items?.length || 0} craft lines
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 8 }}>
                    {(qr.items || []).slice(0, 4).map((it, i) => (
                      <div key={i} style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {it.qty}× [{it.ref}] {it.title}
                        </span>
                        {it.unit_price > 0 && <strong style={{ color: 'var(--gold-light)' }}>{it.unit_price}€</strong>}
                      </div>
                    ))}
                  </div>
                </div>
                {onCreateProformaFromQuote && (
                  <button
                    className="btn-primary"
                    style={{ width: '100%', padding: '7px 12px', fontSize: '0.78rem' }}
                    onClick={() => onCreateProformaFromQuote(qr)}
                  >
                    <FileText size={14} /> Convert to Facture Proforma (EUR)
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Hot Interested Visitors Leaderboard */}
      {summary.hot_leads.length > 0 && (
        <div className="glass-card" style={{ padding: 20 }}>
          <h3 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: 12 }}>
            🔥 Most Engaged Boutiques & Visitors
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))', gap: 12 }}>
            {summary.hot_leads.map((lead, idx) => (
              <div key={idx} className="glass-panel" style={{ padding: 14, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 8 }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <strong style={{ fontSize: '0.9rem', color: lead.is_named_boutique ? 'var(--gold-light)' : 'var(--text-main)' }}>
                      {lead.name}
                    </strong>
                    {lead.hot_actions > 0 ? (
                      <span className="badge badge-emerald">🔥 {lead.hot_actions} hot</span>
                    ) : (
                      <span className="badge badge-sky">{lead.visits} views</span>
                    )}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 3 }}>
                    {[lead.city, lead.country].filter(Boolean).join(', ') || 'Location detecting'} · {lead.device} · {timeAgo(lead.last_seen)}
                  </div>
                  {lead.items_viewed.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 8 }}>
                      {lead.items_viewed.slice(0, 3).map((it, i) => (
                        <span key={i} className="badge badge-muted" style={{ fontSize: '0.67rem' }}>{it.slice(0, 38)}</span>
                      ))}
                    </div>
                  )}
                </div>
                {lead.is_named_boutique && onOpenOutreach && (
                  <button
                    className="btn-secondary"
                    style={{ padding: '5px 10px', fontSize: '0.74rem', marginTop: 4 }}
                    onClick={() =>
                      onOpenOutreach({
                        id: `vis-${idx}`,
                        name: lead.name,
                        country: lead.country || 'Europe',
                        city: lead.city || '',
                        language: lead.country === 'FR' || lead.country === 'BE' ? 'fr' : 'en',
                        categories: ['Lighting & Pendants', 'Baskets & Straw Bags'],
                        focus_notes: `Recently visited your online catalogue (${lead.items_viewed.join(', ')})`,
                      })
                    }
                  >
                    <Send size={12} /> Send Warm Follow-Up Pitch
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Live Chronological Visitor Log */}
      <div className="glass-card" style={{ overflowX: 'auto' }}>
        <div style={{ padding: '16px 18px 8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ fontSize: '1.02rem', fontWeight: 700 }}>Live Visitor Activity Feed ({events.length})</h3>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Newest first</span>
        </div>
        <table className="data-table">
          <thead>
            <tr>
              <th>Time</th>
              <th>Boutique / Visitor</th>
              <th>Location (GeoIP)</th>
              <th>Action & Piece Viewed</th>
              <th>Device</th>
            </tr>
          </thead>
          <tbody>
            {events.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ textAlign: 'center', padding: 34, color: 'var(--text-muted)' }}>
                  No catalogue visits recorded yet. Open your tracked link above (or send a pitch) and click <strong>Refresh Visitors</strong> to see live visits appear here!
                </td>
              </tr>
            ) : (
              events.slice(0, 100).map((ev) => {
                const meta = EVENT_LABELS[ev.event] || { label: ev.event, badge: 'badge-muted' };
                const isMobile = (ev.device || '').toLowerCase().includes('mobile');
                return (
                  <tr key={ev.id}>
                    <td style={{ whiteSpace: 'nowrap', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      <Clock size={12} style={{ display: 'inline', marginRight: 4 }} />
                      {timeAgo(ev.timestamp)}
                    </td>
                    <td>
                      {ev.visitor_ref ? (
                        <span className="badge badge-gold">{ev.visitor_ref}</span>
                      ) : (
                        <span style={{ color: 'var(--text-secondary)', fontSize: '0.82rem' }}>Direct Guest</span>
                      )}
                    </td>
                    <td style={{ fontSize: '0.82rem' }}>
                      {[ev.city, ev.country].filter(Boolean).join(', ') || 'Direct / Local'}
                    </td>
                    <td>
                      <span className={`badge ${meta.badge}`} style={{ marginRight: 6 }}>{meta.label}</span>
                      {ev.detail && <span style={{ fontSize: '0.79rem', color: 'var(--text-secondary)' }}>{ev.detail}</span>}
                    </td>
                    <td style={{ fontSize: '0.78rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                      {isMobile ? <Smartphone size={13} style={{ display: 'inline', marginRight: 4 }} /> : <Laptop size={13} style={{ display: 'inline', marginRight: 4 }} />}
                      {ev.device || 'Web'}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
