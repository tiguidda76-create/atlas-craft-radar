import React, { useMemo } from 'react';
import {
  Globe, Target, Sparkles, TrendingUp, Package, Building2,
  ExternalLink, CheckCircle2, ArrowRight, Store, ShoppingBag,
  Clock, Flame, Send, FileText, Eye
} from 'lucide-react';

const B2B_PLATFORMS = [
  {
    name: 'Faire Europe',
    region: 'FR · UK · DE · NL · ES · IT · Nordics',
    note: 'Largest EU boutique marketplace. Use Faire Direct for 0% commission.',
    url: 'https://www.faire.com',
  },
  {
    name: 'Ankorstore',
    region: 'FR · DE · UK · BE · ES',
    note: 'Strong demand from Mediterranean & boho-chic European concept stores.',
    url: 'https://www.ankorstore.com',
  },
  {
    name: 'Orderchamp',
    region: 'NL · BE · DE · FR',
    note: 'High concentration of Benelux & German independent homeware shops.',
    url: 'https://www.orderchamp.com',
  },
  {
    name: 'MyTindy / The Anou',
    region: 'Global & EU Direct',
    note: 'Specialized Moroccan craft marketplaces connecting makers directly to buyers.',
    url: 'https://mytindy.com',
  },
];

function CategoryRadarChart({ catalogueCounts, prospectDemand }) {
  const axes = useMemo(() => {
    const labels = [
      'Wooden Tableware & Trays',
      'Furniture & Tables',
      'Lighting & Pendants',
      'Baskets & Straw Bags',
      'Mirrors & Wall Decor',
      'Home Decor & Objects',
      'Ceramics & Pottery',
      'Rugs & Textiles',
    ];
    const maxCat = Math.max(...labels.map((l) => catalogueCounts[l] || 0), 1);
    const maxDem = Math.max(...labels.map((l) => prospectDemand[l] || 0), 1);

    return labels.map((label, i) => {
      const angle = (Math.PI * 2 * i) / labels.length - Math.PI / 2;
      return {
        label: label.replace(' & ', ' &\n'),
        shortLabel: label.split(' ')[0],
        fullLabel: label,
        angle,
        catVal: catalogueCounts[label] || 0,
        demVal: prospectDemand[label] || 0,
        catNorm: (catalogueCounts[label] || 0) / maxCat,
        demNorm: (prospectDemand[label] || 0) / maxDem,
      };
    });
  }, [catalogueCounts, prospectDemand]);

  const cx = 175;
  const cy = 165;
  const rMax = 112;

  const polygonPoints = (key) =>
    axes
      .map((a) => {
        const r = Math.max(0.12, a[key]) * rMax;
        return `${cx + Math.cos(a.angle) * r},${cy + Math.sin(a.angle) * r}`;
      })
      .join(' ');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <svg viewBox="0 0 350 330" style={{ width: '100%', maxWidth: 370, height: 'auto' }}>
        {[0.25, 0.5, 0.75, 1].map((lvl) => (
          <polygon
            key={lvl}
            points={axes
              .map((a) => `${cx + Math.cos(a.angle) * rMax * lvl},${cy + Math.sin(a.angle) * rMax * lvl}`)
              .join(' ')}
            fill="none"
            stroke="rgba(148, 163, 184, 0.16)"
            strokeWidth="1"
          />
        ))}
        {axes.map((a, idx) => (
          <g key={idx}>
            <line
              x1={cx}
              y1={cy}
              x2={cx + Math.cos(a.angle) * rMax}
              y2={cy + Math.sin(a.angle) * rMax}
              stroke="rgba(148, 163, 184, 0.16)"
              strokeWidth="1"
            />
            <text
              x={cx + Math.cos(a.angle) * (rMax + 24)}
              y={cy + Math.sin(a.angle) * (rMax + 20)}
              textAnchor="middle"
              dominantBaseline="middle"
              fill="#cbd5e1"
              fontSize="10"
              fontWeight="600"
            >
              {a.shortLabel}
            </text>
          </g>
        ))}

        {/* Buyer Demand Polygon */}
        <polygon
          points={polygonPoints('demNorm')}
          fill="rgba(56, 189, 248, 0.18)"
          stroke="#38bdf8"
          strokeWidth="2"
        />
        {/* Catalogue Supply Polygon */}
        <polygon
          points={polygonPoints('catNorm')}
          fill="rgba(230, 161, 92, 0.24)"
          stroke="#e6a15c"
          strokeWidth="2.2"
        />

        {axes.map((a, idx) => {
          const r = Math.max(0.12, a.catNorm) * rMax;
          return (
            <circle
              key={`c-${idx}`}
              cx={cx + Math.cos(a.angle) * r}
              cy={cy + Math.sin(a.angle) * r}
              r="3.6"
              fill="#f6c48a"
            />
          );
        })}
      </svg>

      <div style={{ display: 'flex', gap: 18, fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 4 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 10, height: 10, borderRadius: 3, background: '#e6a15c' }} />
          Your Catalogue Stock ({Object.values(catalogueCounts).reduce((a, b) => a + b, 0)})
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 10, height: 10, borderRadius: 3, background: '#38bdf8' }} />
          EU Buyer Demand
        </span>
      </div>
    </div>
  );
}

export default function RadarAnalytics({
  prospects,
  catalogue,
  pitchedMap = {},
  visitorData = null,
  onOpenOutreach,
  onCreateProformaFromQuote,
  onSelectCountry,
  onSelectCategory,
  onNavigate,
}) {
  const stats = useMemo(() => {
    const byCountry = {};
    const byType = {};
    const byStage = {};
    const demandByCat = {};
    const catalogueByCat = {};

    prospects.forEach((p) => {
      byCountry[p.country] = (byCountry[p.country] || 0) + 1;
      byType[p.client_type] = (byType[p.client_type] || 0) + 1;
      byStage[p.stage] = (byStage[p.stage] || 0) + 1;
      (p.categories || []).forEach((c) => {
        demandByCat[c] = (demandByCat[c] || 0) + 1;
      });
    });

    catalogue.forEach((c) => {
      catalogueByCat[c.category] = (catalogueByCat[c.category] || 0) + 1;
    });

    return {
      totalProspects: prospects.length,
      highFit: prospects.filter((p) => (p.fit_score || 0) >= 90).length,
      contacted: prospects.filter((p) => p.stage !== 'New').length,
      countriesCount: Object.keys(byCountry).length,
      wholesalers: byType['Wholesaler / B2B'] || 0,
      countries: Object.entries(byCountry).sort((a, b) => b[1] - a[1]),
      types: Object.entries(byType).sort((a, b) => b[1] - a[1]),
      demandByCat,
      catalogueByCat,
    };
  }, [prospects, catalogue]);

  const maxCountry = stats.countries[0]?.[1] || 1;

  // Build Follow-Up Queue from pitchedMap + CRM contacted leads (Day +4 & Day +10 cadence)
  const followUpQueue = useMemo(() => {
    const seen = new Set();
    const items = [];
    const now = Date.now();

    Object.entries(pitchedMap || {}).forEach(([k, info]) => {
      if (!info || !info.name) return;
      const norm = String(info.name).trim().toLowerCase();
      if (seen.has(norm)) return;
      seen.add(norm);
      const ts = info.pitchedAt ? new Date(info.pitchedAt).getTime() : now;
      const daysAgo = Math.max(0, Math.floor((now - ts) / (1000 * 60 * 60 * 24)));
      const matchedProspect = prospects.find((p) => String(p.name || '').trim().toLowerCase() === norm);
      if (matchedProspect && ['Order Won', 'Replied'].includes(matchedProspect.stage)) return;

      const status =
        daysAgo >= 10
          ? { label: 'Day +10 Final Follow-Up Due', color: '#f87171', urgent: true }
          : daysAgo >= 4
          ? { label: 'Day +4 Follow-Up Due Now', color: '#fbbf24', urgent: true }
          : { label: `Pitched ${daysAgo === 0 ? 'today' : `${daysAgo}d ago`} · Next in ${Math.max(1, 4 - daysAgo)}d`, color: '#38bdf8', urgent: false };

      items.push({
        key: k,
        name: info.name,
        channel: info.channel || 'Email',
        daysAgo,
        status,
        prospect: matchedProspect || {
          id: k,
          name: info.name,
          country: 'Europe',
          language: 'en',
          categories: ['Home Decor & Objects'],
          focus_notes: `Previously pitched via ${info.channel || 'Email'}`,
        },
      });
    });

    return items.sort((a, b) => b.daysAgo - a.daysAgo).slice(0, 8);
  }, [pitchedMap, prospects]);

  const hotVisitors = (visitorData?.summary?.hot_leads || []).slice(0, 5);
  const quoteRequests = (visitorData?.quote_requests || []).slice(0, 4);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {/* Hero Banner */}
      <div
        className="glass-card"
        style={{
          padding: '22px 26px',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 18,
          background:
            'linear-gradient(125deg, rgba(230, 161, 92, 0.14) 0%, rgba(13, 18, 30, 0.9) 55%, rgba(16, 185, 129, 0.1) 100%)',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6, flexWrap: 'wrap' }}>
            <span className="badge badge-gold">MARRAKECH SOURCING PARTNER</span>
            <span className="badge badge-emerald">MADE TO ORDER · MEDIUM &amp; BULK B2B</span>
            <span className="badge badge-sky">EUROPE B2B EXPANSION</span>
          </div>
          <h2 className="font-editorial" style={{ fontSize: '1.9rem', fontWeight: 700, letterSpacing: '0.01em' }}>
            Atlas Craft Radar — European B2B Opportunity Center
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', maxWidth: 680, marginTop: 4 }}>
            Discover thousands of European wholesalers, concept stores, physical boutiques, and online shops—then
            match them directly to your <strong>{catalogue.length} categorized craft cards</strong> in The Marrakech Collective.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn-primary" onClick={() => onNavigate('scanner')}>
            <Target size={16} /> Scan More EU Cities
          </button>
          <button className="btn-secondary" onClick={() => onNavigate('catalogue')}>
            <Package size={16} /> Open {catalogue.length}-Card Catalogue
          </button>
          <a
            href="https://marrakech-collective-catalogue.vercel.app"
            target="_blank"
            rel="noreferrer"
            className="btn-secondary"
            style={{ textDecoration: 'none', borderColor: 'var(--gold)', color: 'var(--gold-light)' }}
          >
            <ExternalLink size={15} /> Website Catalogue
          </a>
        </div>
      </div>

      {/* KPI Strip */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))',
          gap: 14,
        }}
      >
        {[
          {
            label: 'EU Prospects Tracked',
            value: stats.totalProspects,
            sub: `Across ${stats.countriesCount} European countries`,
            icon: Globe,
            color: '#38bdf8',
          },
          {
            label: 'High-Fit Targets (90+)',
            value: stats.highFit,
            sub: `${stats.wholesalers} B2B wholesalers ready`,
            icon: TrendingUp,
            color: '#e6a15c',
          },
          {
            label: 'Catalogue Pieces Ready',
            value: catalogue.length,
            sub: `${Object.keys(stats.catalogueByCat).length} organized craft categories`,
            icon: Package,
            color: '#10b981',
          },
          {
            label: 'Active Outreach Pipeline',
            value: stats.contacted,
            sub: `${stats.totalProspects - stats.contacted} fresh leads to pitch`,
            icon: CheckCircle2,
            color: '#c084fc',
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="glass-card" style={{ padding: '18px 20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>{kpi.label}</span>
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 9,
                    background: `${kpi.color}1f`,
                    color: kpi.color,
                    display: 'grid',
                    placeItems: 'center',
                  }}
                >
                  <Icon size={17} />
                </div>
              </div>
              <div style={{ fontSize: '1.9rem', fontWeight: 800, lineHeight: 1.1 }}>{kpi.value}</div>
              <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 6 }}>{kpi.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Today's Follow-Up Queue & Hot Catalogue Alerts */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: 16,
        }}
      >
        {/* Follow-Up Cadence Queue (Day +4 / Day +10) */}
        <div className="glass-card" style={{ padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div>
              <h3 style={{ fontSize: '0.98rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Clock size={16} color="var(--gold)" /> Follow-Up Queue (Day +4 &amp; +10)
              </h3>
              <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 2 }}>
                75% of European boutique orders close on Follow-Up #1 or #2.
              </p>
            </div>
            <span className="badge badge-gold">{followUpQueue.length} tracked</span>
          </div>

          {followUpQueue.length === 0 ? (
            <div style={{ padding: 14, borderRadius: 10, background: 'rgba(255,255,255,0.03)', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              No pitches logged yet. Pitch boutiques in <strong>Scout &amp; Scanner</strong> or <strong>Suivi Prospects</strong> — they automatically appear here with Day +4 &amp; Day +10 follow-up reminders.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {followUpQueue.map((fu) => (
                <div
                  key={fu.key}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                    padding: '9px 12px',
                    borderRadius: 10,
                    background: fu.status.urgent ? 'rgba(251,191,36,0.08)' : 'rgba(255,255,255,0.03)',
                    border: fu.status.urgent ? '1px solid rgba(251,191,36,0.35)' : '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: '0.84rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {fu.name}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: fu.status.color, fontWeight: 600 }}>
                      {fu.status.label} · via {fu.channel}
                    </div>
                  </div>
                  {onOpenOutreach && (
                    <button
                      className="btn-secondary"
                      style={{ padding: '5px 10px', fontSize: '0.73rem', flexShrink: 0 }}
                      onClick={() => onOpenOutreach(fu.prospect)}
                    >
                      <Send size={12} /> Follow Up
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Hot Catalogue Visitors & Incoming Quote Bags */}
        <div className="glass-card" style={{ padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div>
              <h3 style={{ fontSize: '0.98rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Flame size={16} color="#10b981" /> Hot Catalogue Visitors &amp; Quotes
              </h3>
              <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 2 }}>
                Boutiques actively browsing your catalogue or submitting a Quote Bag.
              </p>
            </div>
            <button className="btn-ghost" style={{ padding: '4px 9px', fontSize: '0.74rem' }} onClick={() => onNavigate('visitors')}>
              <Eye size={13} /> All Visitors
            </button>
          </div>

          {quoteRequests.length === 0 && hotVisitors.length === 0 ? (
            <div style={{ padding: 14, borderRadius: 10, background: 'rgba(255,255,255,0.03)', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              Share your tracked catalogue links (<code>?ref=BoutiqueName</code>) — visitors and Quote Bags appear here live with 1-click Proforma Invoice conversion.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {quoteRequests.map((qr) => (
                <div
                  key={qr.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                    padding: '9px 12px',
                    borderRadius: 10,
                    background: 'rgba(16,185,129,0.1)',
                    border: '1px solid rgba(16,185,129,0.4)',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: '0.84rem', color: '#6ee7b7' }}>
                      🛍️ Quote Bag · {qr.buyer_name || qr.visitor_ref || 'Catalogue Buyer'}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                      {qr.items?.length || 0} crafts selected · {qr.buyer_location || [qr.city, qr.country].filter(Boolean).join(', ') || 'Europe'}
                    </div>
                  </div>
                  {onCreateProformaFromQuote && (
                    <button
                      className="btn-primary"
                      style={{ padding: '5px 10px', fontSize: '0.73rem', flexShrink: 0 }}
                      onClick={() => onCreateProformaFromQuote(qr)}
                    >
                      <FileText size={12} /> → Proforma
                    </button>
                  )}
                </div>
              ))}

              {hotVisitors.slice(0, 4).map((hv, idx) => (
                <div
                  key={`${hv.name}-${idx}`}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                    padding: '8px 12px',
                    borderRadius: 10,
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: '0.83rem' }}>
                      {hv.is_named_boutique ? '🎯 ' : '🌍 '}
                      {hv.name}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      {[hv.city, hv.country].filter(Boolean).join(', ') || 'Direct'} · {hv.visits} actions · {hv.hot_actions} hot clicks
                    </div>
                  </div>
                  {onOpenOutreach && (
                    <button
                      className="btn-secondary"
                      style={{ padding: '5px 10px', fontSize: '0.72rem', flexShrink: 0 }}
                      onClick={() =>
                        onOpenOutreach({
                          id: `vis-${hv.name}`,
                          name: hv.name,
                          country: hv.country || 'Europe',
                          city: hv.city || '',
                          language: hv.country === 'FR' || hv.country === 'BE' ? 'fr' : 'en',
                          categories: ['Home Decor & Objects'],
                          focus_notes: `Visited online catalogue (${hv.visits} actions): ${(hv.items_viewed || []).join(', ')}`,
                        })
                      }
                    >
                      <Send size={12} /> Warm Pitch
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Main Radar Grid: Spider Radar + Country Breakdown */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
          gap: 18,
        }}
      >
        {/* Supply vs Demand Radar */}
        <div className="glass-card" style={{ padding: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700 }}>Craft Category Radar</h3>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Your {catalogue.length} Marrakech Collective cards vs. European buyer demand
              </p>
            </div>
            <Sparkles size={18} color="#e6a15c" />
          </div>
          <CategoryRadarChart catalogueCounts={stats.catalogueByCat} prospectDemand={stats.demandByCat} />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 14 }}>
            {Object.entries(stats.catalogueByCat)
              .sort((a, b) => b[1] - a[1])
              .map(([cat, count]) => (
                <button
                  key={cat}
                  className="btn-ghost"
                  style={{ border: '1px solid rgba(230,161,92,0.2)', fontSize: '0.74rem', padding: '4px 9px' }}
                  onClick={() => {
                    onSelectCategory(cat);
                    onNavigate('catalogue');
                  }}
                >
                  {cat} <strong style={{ color: '#e6a15c' }}>({count})</strong>
                </button>
              ))}
          </div>
        </div>

        {/* European Countries Breakdown */}
        <div className="glass-card" style={{ padding: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700 }}>European Market Coverage</h3>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Click any country to filter your CRM prospect radar
              </p>
            </div>
            <Globe size={18} color="#38bdf8" />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {stats.countries.map(([country, count]) => (
              <div
                key={country}
                onClick={() => {
                  onSelectCountry(country);
                  onNavigate('prospects');
                }}
                style={{ cursor: 'pointer' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.83rem', marginBottom: 4 }}>
                  <span style={{ fontWeight: 600 }}>{country}</span>
                  <span style={{ color: 'var(--gold-light)', fontWeight: 700 }}>{count} prospects</span>
                </div>
                <div
                  style={{
                    height: 8,
                    borderRadius: 99,
                    background: 'rgba(148, 163, 184, 0.14)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${Math.max(8, (count / maxCountry) * 100)}%`,
                      height: '100%',
                      borderRadius: 99,
                      background: 'linear-gradient(90deg, #e6a15c, #38bdf8)',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Row: Client Mix + B2B Wholesale Marketplaces */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: 18,
        }}
      >
        <div className="glass-card" style={{ padding: 22 }}>
          <h3 style={{ fontSize: '1.02rem', fontWeight: 700, marginBottom: 12 }}>Buyer Channel Mix</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {stats.types.map(([type, count]) => (
              <div
                key={type}
                className="glass-panel"
                style={{ padding: 14, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {type.includes('Wholesaler') ? (
                    <Building2 size={16} color="#e6a15c" />
                  ) : type.includes('Online') ? (
                    <ShoppingBag size={16} color="#38bdf8" />
                  ) : (
                    <Store size={16} color="#10b981" />
                  )}
                  <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>{type}</span>
                </div>
                <strong style={{ fontSize: '1.1rem', color: 'var(--gold-light)' }}>{count}</strong>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 14, fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            Tip: Pitch <strong>Concept Stores, Interior Studios &amp; Wholesalers</strong> with your <strong>made-to-order sourcing</strong>{' '}
            and medium-to-bulk collection development (2–3+ weeks production, quoted per order).
          </div>
        </div>

        <div className="glass-card" style={{ padding: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ fontSize: '1.02rem', fontWeight: 700 }}>European B2B Marketplaces</h3>
            <span className="badge badge-purple">Inbound Scale</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {B2B_PLATFORMS.map((pl) => (
              <a
                key={pl.name}
                href={pl.url}
                target="_blank"
                rel="noreferrer"
                className="glass-panel"
                style={{
                  padding: '11px 14px',
                  textDecoration: 'none',
                  color: 'inherit',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--gold-light)' }}>
                    {pl.name} <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)', fontWeight: 500 }}>· {pl.region}</span>
                  </div>
                  <div style={{ fontSize: '0.77rem', color: 'var(--text-secondary)', marginTop: 2 }}>{pl.note}</div>
                </div>
                <ExternalLink size={15} color="#94a3b8" style={{ flexShrink: 0 }} />
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
