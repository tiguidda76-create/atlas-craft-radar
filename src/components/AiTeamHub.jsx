import React, { useState } from 'react';
import {
  Bot, Sparkles, Send, Copy, Check, Mail, MessageSquare, Package,
  Truck, Radar, UserCheck, PlusCircle, RefreshCw
} from 'lucide-react';
import { buildSmartEmailHref, isMobileDevice } from '../utils/outreachHelpers.js';

const AI_AGENTS = [
  {
    id: 'hermes',
    name: 'Hermes IA — Closer & Reply Coach',
    badge: '24/7 CLOSING',
    color: '#e6a15c',
    icon: UserCheck,
    desc: 'Paste any European buyer reply (price objection, production lead time, shipping question) → get an instant diplomatic reply ready for Gmail or WhatsApp.',
    placeholder: 'Paste the prospect\'s email or WhatsApp message here (e.g., "What are your prices and lead times for 20 doum pendant lamps shipped to Lyon?")...',
  },
  {
    id: 'curator',
    name: 'Curator IA — Catalogue Bundler',
    badge: '165 CARDS',
    color: '#10b981',
    icon: Package,
    desc: 'Builds curated B2B assortments from your Marrakech Collective reference catalogue matched to a buyer\'s style, country, and budget.',
    placeholder: 'Describe the client (e.g., "Boho concept store in Copenhagen, €1500 budget, loves raffia lamps, baskets & wooden trays")...',
  },
  {
    id: 'logistics',
    name: 'Export IA — Shipping & Customs',
    badge: 'EU LOGISTICS',
    color: '#38bdf8',
    icon: Truck,
    desc: 'Instant guidance on Marrakech → EU parcel/pallet shipping, fragile ceramic crating, HS customs codes, and EUR.1 duty-free certificates.',
    placeholder: 'Ask about shipping & customs (e.g., "Best way to ship 25 kg of wooden trays and straw baskets to Amsterdam?")...',
  },
  {
    id: 'scout',
    name: 'Scout IA — EU Market Strategist',
    badge: 'HUNTING PLAN',
    color: '#c084fc',
    icon: Radar,
    desc: 'Generates city-by-city European hunting playbooks and daily outreach sequences to scale from 59 to 1,000+ leads.',
    placeholder: 'Enter target market (e.g., "Plan a 7-day hunt for luxury coastal concept stores in South of France & Spain")...',
  },
];

export default function AiTeamHub({
  apiBase,
  catalogue,
  artisanProfile,
  onSelectRecommendedCards,
}) {
  const [activeAgent, setActiveAgent] = useState(AI_AGENTS[0]);
  const [prompt, setPrompt] = useState('');
  const [prospectName, setProspectName] = useState('');
  const [country, setCountry] = useState('France');
  const [language, setLanguage] = useState('fr');
  const [budgetEur, setBudgetEur] = useState(450);
  const [loading, setLoading] = useState(false);
  const [reply, setReply] = useState('');
  const [recommendedItems, setRecommendedItems] = useState([]);
  const [copied, setCopied] = useState(false);

  const runAgent = async (e) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    setLoading(true);
    setRecommendedItems([]);
    try {
      const resp = await fetch(`${apiBase}/api/ai-team/assist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agent: activeAgent.id,
          prompt,
          language,
          prospect_name: prospectName,
          country,
          budget_eur: Number(budgetEur) || 450,
        }),
      });
      if (resp.ok) {
        const data = await resp.json();
        setReply(data.reply || '');
        setRecommendedItems(data.recommended_items || []);
        setLoading(false);
        return;
      }
    } catch {
      // Static fallback when deployed without Python backend
    }

    // Smart client-side fallback so Vercel static site also has a working AI Team
    const wa = artisanProfile?.whatsapp || '+212 632 155 430';
    const em = artisanProfile?.email || 'tiguidda76@gmail.com';
    if (activeAgent.id === 'curator') {
      const low = prompt.toLowerCase();
      const picks = [...catalogue]
        .sort((a, b) => {
          const sa = `${a.title_en} ${a.category}`.toLowerCase().split(' ').filter((w) => w.length > 3 && low.includes(w)).length;
          const sb = `${b.title_en} ${b.category}`.toLowerCase().split(' ').filter((w) => w.length > 3 && low.includes(w)).length;
          return sb - sa;
        })
        .slice(0, 8);
      setRecommendedItems(picks);
      setReply(
        `Catalogue Curator IA — Curated ${picks.length}-Piece Reference Selection (~€${budgetEur}, Made to Order) for ${country}:\n\n` +
          picks.map((it) => `• ${it.card_number} — ${it.title_en} (${it.category}) · ${it.price_display}`).join('\n')
      );
    } else if (activeAgent.id === 'logistics') {
      setReply(
        `Export & Logistics IA — Marrakech → ${country}:\n\n` +
          `• Production Lead Time: Handcrafted to order by partner artisans (typically 2–3+ weeks depending on models & volume, prior to shipping).\n` +
          `• Medium Air Shipments: DHL Express / FedEx Priority (transit quoted per order).\n` +
          `• Bulk & Wholesale Pallets: Road groupage via Tangier Med → EU (transit & freight quoted per order).\n` +
          `• HS Codes: Wooden trays 4419.90 | Straw/Doum baskets 4602.19 | Lamps 9405.19 | Ceramics 6912.00.\n` +
          `• Paperwork: Proforma Invoice with ICE 1161674000043 + VAT Exemption (Art 91-II-1° CGI) + Packing List.`
      );
    } else {
      const greet = language === 'fr' ? `Bonjour ${prospectName || 'l\'équipe'},` : `Hello ${prospectName || 'Team'},`;
      setReply(
        language === 'fr'
          ? `${greet}\n\nMerci beaucoup pour votre message ! Nous travaillons sur commande à Marrakech avec notre réseau de maîtres artisans (sans stock, délai habituel de fabrication de 2 à 3 semaines selon les pièces et les quantités) principalement pour des commandes de moyennes à grandes quantités.\n\nPartagez-moi les références et quantités souhaitées afin que je vous prépare un devis précis en EUR incluant le délai exact et l'expédition vers ${country}.\n\nBien cordialement,\nHassan Tiguidda — The Marrakech Collective\nWhatsApp: ${wa} | Email: ${em}`
          : `${greet}\n\nThank you for your reply! We work made-to-order in Marrakech through our network of local master artisans (no off-the-shelf stock; typical production lead time is 2–3+ weeks depending on pieces and quantities), focusing mainly on medium and bulk B2B orders.\n\nShare your selected references and estimated quantities and I'll prepare a tailored EUR proforma quote with exact production and shipping timelines to ${country}.\n\nWarm regards,\nHassan Tiguidda — The Marrakech Collective\nWhatsApp: ${wa} | Email: ${em}`
      );
    }
    setLoading(false);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(reply);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const mobile = isMobileDevice();
  const gmailUrl = buildSmartEmailHref({
    subject: language === 'fr' ? 'Sourcing & créations artisanales du Maroc · The Marrakech Collective' : 'Moroccan Craft Sourcing & Made-to-Order Collections · The Marrakech Collective',
    body: reply,
  });
  const waUrl = `https://wa.me/?text=${encodeURIComponent(reply)}`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Header */}
      <div className="glass-card" style={{ padding: 22 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
          <span className="badge badge-gold">AI TEAM · 24/7</span>
          <span className="badge badge-emerald">4 SPECIALIST AGENTS ACTIVE</span>
        </div>
        <h2 className="font-editorial" style={{ fontSize: '1.75rem', fontWeight: 700 }}>
          Atlas Craft AI Team — Autonomous Sales, Curation & Export Squad
        </h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.86rem', marginTop: 4 }}>
          Select a specialist AI agent below to reply to European buyers, curate B2B assortments from your reference catalogue,
          or prepare Marrakech → EU export quotes.
        </p>

        {/* Agent Selector Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 12, marginTop: 16 }}>
          {AI_AGENTS.map((ag) => {
            const Icon = ag.icon;
            const active = activeAgent.id === ag.id;
            return (
              <button
                key={ag.id}
                onClick={() => {
                  setActiveAgent(ag);
                  setReply('');
                  setRecommendedItems([]);
                }}
                className="glass-panel"
                style={{
                  padding: 15,
                  textAlign: 'left',
                  cursor: 'pointer',
                  color: 'inherit',
                  borderColor: active ? ag.color : 'var(--border-subtle)',
                  background: active ? `${ag.color}18` : undefined,
                  transition: 'all 0.2s ease',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <div style={{ width: 32, height: 32, borderRadius: 9, background: `${ag.color}22`, color: ag.color, display: 'grid', placeItems: 'center' }}>
                    <Icon size={17} />
                  </div>
                  <span className="badge badge-muted" style={{ fontSize: '0.66rem', color: ag.color }}>{ag.badge}</span>
                </div>
                <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>{ag.name}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 4, lineHeight: 1.4 }}>{ag.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Agent Workspace */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 18 }}>
        <form onSubmit={runAgent} className="glass-card" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Bot size={18} color={activeAgent.color} />
            <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>{activeAgent.name}</h3>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <input
              className="input-dark"
              placeholder="Client / Boutique Name (optional)"
              value={prospectName}
              onChange={(e) => setProspectName(e.target.value)}
            />
            <select className="input-dark" value={country} onChange={(e) => setCountry(e.target.value)}>
              {['France', 'United Kingdom', 'Netherlands', 'Belgium', 'Germany', 'Spain', 'Italy', 'Denmark', 'Sweden', 'Switzerland', 'Portugal'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <select className="input-dark" value={language} onChange={(e) => setLanguage(e.target.value)}>
              <option value="fr">Reply Language: Français</option>
              <option value="en">Reply Language: English</option>
              <option value="es">Reply Language: Español</option>
              <option value="de">Reply Language: Deutsch</option>
              <option value="it">Reply Language: Italiano</option>
              <option value="nl">Reply Language: Nederlands</option>
            </select>
            {activeAgent.id === 'curator' && (
              <input
                type="number"
                className="input-dark"
                value={budgetEur}
                onChange={(e) => setBudgetEur(e.target.value)}
                placeholder="Target Budget (€)"
              />
            )}
          </div>

          <textarea
            className="input-dark"
            rows={7}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={activeAgent.placeholder}
            style={{ resize: 'vertical', lineHeight: 1.5 }}
          />

          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? <RefreshCw size={15} className="spin" /> : <Sparkles size={15} />}
            {loading ? 'Agent Working...' : `Run ${activeAgent.name.split('—')[0].trim()}`}
          </button>
        </form>

        {/* Output Panel */}
        <div className="glass-card" style={{ padding: 22, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>AI Agent Output</h3>
              {reply && (
                <div style={{ display: 'flex', gap: 6 }}>
                  <button className="btn-ghost" onClick={handleCopy}>
                    {copied ? <Check size={14} color="#10b981" /> : <Copy size={14} />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                  <a href={gmailUrl} target={mobile ? undefined : '_blank'} rel={mobile ? undefined : 'noreferrer'} className="btn-ghost" style={{ textDecoration: 'none' }}>
                    <Mail size={14} /> {mobile ? 'Gmail App' : 'Gmail'}
                  </a>
                  <a href={waUrl} target="_blank" rel="noreferrer" className="btn-ghost" style={{ textDecoration: 'none' }}>
                    <MessageSquare size={14} /> WA
                  </a>
                </div>
              )}
            </div>

            {reply ? (
              <textarea
                className="input-dark"
                rows={12}
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                style={{ width: '100%', lineHeight: 1.55 }}
              />
            ) : (
              <div style={{ padding: '44px 20px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem', border: '1px dashed var(--border-subtle)', borderRadius: 12 }}>
                Enter a buyer reply, curation brief, or export question on the left and launch your AI specialist.
              </div>
            )}
          </div>

          {recommendedItems.length > 0 && (
            <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--gold-light)' }}>
                  Matched Catalogue Cards ({recommendedItems.length})
                </span>
                <button
                  className="btn-primary"
                  style={{ padding: '5px 11px', fontSize: '0.75rem' }}
                  onClick={() => onSelectRecommendedCards(recommendedItems.map((i) => i.id))}
                >
                  <PlusCircle size={13} /> Load into PDF Lookbook
                </button>
              </div>
              <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
                {recommendedItems.map((it) => (
                  <div key={it.id} style={{ width: 92, flexShrink: 0 }}>
                    <img src={it.web_image} alt={it.title_en} style={{ width: 92, height: 118, objectFit: 'cover', borderRadius: 8, display: 'block' }} />
                    <div style={{ fontSize: '0.67rem', color: 'var(--text-secondary)', marginTop: 3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {it.card_number} · {it.price_display}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
