import React from 'react';
import {
  Activity, BookOpen, CheckCircle2, AlertTriangle, Truck, ShieldCheck, Globe, Sparkles
} from 'lucide-react';

export default function OperationsGuide({
  mode, // 'health' | 'guide'
  backendOnline,
  googlePlacesConfigured,
  prospects,
  catalogue,
  onOpenSettings,
}) {
  if (mode === 'health') {
    const untouchedHighFit = prospects.filter((p) => p.stage === 'New' && (p.fit_score || 0) >= 90);
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div className="glass-card" style={{ padding: 22 }}>
          <div style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
            <span className="badge badge-emerald">SYSTEM HEALTH & ALERTS</span>
          </div>
          <h2 className="font-editorial" style={{ fontSize: '1.7rem', fontWeight: 700 }}>
            Alerts, Radar Health & Daily Action Queue
          </h2>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, marginTop: 16 }}>
            <div className="glass-panel" style={{ padding: 15 }}>
              <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>FastAPI Local Backend</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6, fontWeight: 700 }}>
                {backendOnline ? <CheckCircle2 size={18} color="#10b981" /> : <AlertTriangle size={18} color="#e6a15c" />}
                {backendOnline ? 'Online (Port 8095 · SQLite Active)' : 'Static Cloud Mode (Vercel)'}
              </div>
            </div>

            <div className="glass-panel" style={{ padding: 15 }}>
              <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Google Places API (New)</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6, fontWeight: 700 }}>
                {googlePlacesConfigured ? <CheckCircle2 size={18} color="#10b981" /> : <AlertTriangle size={18} color="#e6a15c" />}
                {googlePlacesConfigured ? 'Connected & Ready' : 'Not Configured'}
              </div>
              {!googlePlacesConfigured && (
                <button className="btn-ghost" style={{ padding: '4px 0', marginTop: 6, color: 'var(--gold-light)' }} onClick={onOpenSettings}>
                  Configure Key →
                </button>
              )}
            </div>

            <div className="glass-panel" style={{ padding: 15 }}>
              <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Catalogue Indexed</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6, fontWeight: 700 }}>
                <CheckCircle2 size={18} color="#10b981" /> {catalogue.length} Cards Ready (8 Categories)
              </div>
            </div>

            <div className="glass-panel" style={{ padding: 15 }}>
              <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>High-Fit Leads Waiting</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6, fontWeight: 700 }}>
                <Activity size={18} color="#38bdf8" /> {untouchedHighFit.length} Hot Prospects (Score 90+)
              </div>
            </div>
          </div>
        </div>

        <div className="glass-card" style={{ padding: 22 }}>
          <h3 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: 10 }}>
            Priority Outreach Queue (Top Untouched 90+ Fit Leads)
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 10 }}>
            {untouchedHighFit.slice(0, 12).map((p) => (
              <div key={p.id} className="glass-panel" style={{ padding: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: '0.88rem' }}>{p.name}</strong>
                  <span className="badge badge-emerald">{p.fit_score}</span>
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 3 }}>
                  {p.country} · {p.client_type}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="glass-card" style={{ padding: 22 }}>
        <span className="badge badge-gold">PLAYBOOK EXPORT MAROC → EUROPE</span>
        <h2 className="font-editorial" style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: 6 }}>
          The Marrakech Collective — B2B Export & Closing Guide
        </h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.86rem', marginTop: 4 }}>
          Essential customs HS codes, shipping channels, Auto-Entrepreneur invoicing rules, and B2B closing scripts.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 14, marginTop: 18 }}>
          <div className="glass-panel" style={{ padding: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#e6a15c', fontWeight: 700, marginBottom: 8 }}>
              <Truck size={17} /> Production &amp; Shipping (Medium to Bulk)
            </div>
            <ul style={{ paddingLeft: 18, fontSize: '0.82rem', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: 6 }}>
              <li><strong>Made-to-Order Production:</strong> Handcrafted on demand by partner artisans (typically 2–3+ weeks depending on models &amp; volume, prior to shipping).</li>
              <li><strong>Medium Air Shipments (1–30 kg):</strong> DHL Express / FedEx Priority / Chronopost Maroc (transit &amp; freight quoted per order).</li>
              <li><strong>Bulk Wholesale (30 kg – Pallet):</strong> Road groupage Marrakech → Tangier Med → Algeciras / Marseille / Paris / Benelux (quoted per order).</li>
              <li><strong>Fragile Packaging:</strong> Double-walled cartons + foam sleeves for Zellige trays &amp; Beldi glass; wood crates for pallets.</li>
            </ul>
          </div>

          <div className="glass-panel" style={{ padding: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#38bdf8', fontWeight: 700, marginBottom: 8 }}>
              <Globe size={17} /> EU Customs HS Codes (Moroccan Crafts)
            </div>
            <ul style={{ paddingLeft: 18, fontSize: '0.82rem', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: 6 }}>
              <li><strong>Wooden Trays & Tableware:</strong> `4419.90`</li>
              <li><strong>Doum / Palm Baskets & Straw Totes:</strong> `4602.19`</li>
              <li><strong>Natural Fiber & Brass Lamps:</strong> `9405.19` / `9405.29`</li>
              <li><strong>Ceramics & Beldi Glassware:</strong> `6912.00` / `7013.28`</li>
              <li><strong>Handwoven Berber Rugs:</strong> `5701.10`</li>
              <li><strong>Raffia Mirrors & Wooden Furniture:</strong> `7009.92` / `9403.60`</li>
            </ul>
          </div>

          <div className="glass-panel" style={{ padding: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#10b981', fontWeight: 700, marginBottom: 8 }}>
              <ShieldCheck size={17} /> Auto-Entrepreneur Legal & Payment
            </div>
            <ul style={{ paddingLeft: 18, fontSize: '0.82rem', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: 6 }}>
              <li>Always include <strong>ICE 1161674000043</strong> and VAT exemption note (<strong>Art 91-II-1° CGI</strong>) on every Facture Proforma.</li>
              <li>Standard B2B terms: <strong>50% deposit</strong> upon order confirmation, <strong>50% balance</strong> with packing photos before dispatch.</li>
              <li>For orders over €6,000, request an <strong>EUR.1 Certificate</strong> for 0% EU import duty under the EU–Morocco Agreement.</li>
            </ul>
          </div>

          <div className="glass-panel" style={{ padding: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#c084fc', fontWeight: 700, marginBottom: 8 }}>
              <Sparkles size={17} /> Daily 15-Minute Client Engine
            </div>
            <ul style={{ paddingLeft: 18, fontSize: '0.82rem', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: 6 }}>
              <li>Scan 1 new European city in <strong>Live Places Scanner</strong> (pick a high-yield niche).</li>
              <li>Save top 10 boutiques (≥ 4.4★) into <strong>EU Prospects</strong>.</li>
              <li>Select 8 matching craft cards in <strong>Craft Catalogue</strong>, export a PDF Lookbook, and send short-subject Gmail/WhatsApp pitches.</li>
              <li>Use <strong>AI Team (Hermes IA)</strong> to reply fast to every buyer response.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
