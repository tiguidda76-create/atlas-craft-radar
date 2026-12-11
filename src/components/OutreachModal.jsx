import React, { useState, useEffect } from 'react';
import { X, Copy, Check, Mail, MessageSquare, Sparkles, Languages, Send } from 'lucide-react';

const LANGUAGES = [
  { code: 'en', label: 'English (UK / Nordics / EU)' },
  { code: 'fr', label: 'Français (FR / BE / CH)' },
  { code: 'es', label: 'Español (ES)' },
  { code: 'de', label: 'Deutsch (DE / CH / AT)' },
  { code: 'it', label: 'Italiano (IT)' },
  { code: 'nl', label: 'Nederlands (NL / BE)' },
];

function buildOfflinePitch(prospect, lang, selectedItems, artisanProfile) {
  const brand = artisanProfile?.brand || 'The Marrakech Collective';
  const legal = artisanProfile?.legal_name || 'AUTO-ENTREPRENEUR : HASSAN TIGUIDDA';
  const ice = artisanProfile?.ice || '1161674000043';
  const wa = artisanProfile?.whatsapp || '+212 632 155 430';
  const em = artisanProfile?.email || 'tiguidda76@gmail.com';
  const sig = `Hassan Tiguidda — ${brand} (Marrakech, Morocco)\nOnline Catalogue (151 pieces): https://marrakech-collective-catalogue.vercel.app\n${legal} | ICE: ${ice}\nWhatsApp / Tel: ${wa} | Email: ${em}`;
  const cats = (prospect.categories || []).slice(0, 3).join(', ') || 'Moroccan handmade crafts';
  const skuNote =
    selectedItems.length > 0
      ? `\nSelected Catalogue Pieces: ${selectedItems
          .slice(0, 6)
          .map((i) => `${i.card_number} (${i.title_en})`)
          .join(', ')}`
      : '';

  if (lang === 'fr') {
    return {
      subject: `Artisan à Marrakech – ${brand}`,
      body: `Bonjour l'équipe de ${prospect.name},\n\nNous admirons beaucoup votre sélection autour de : ${cats}.\n\nBasés directement à Marrakech (${brand}), nous réalisons de l'artisanat marocain authentique fait main (plateaux bois & zellige, luminaires en fibre naturelle, vannerie & cabas, mobilier beldi, miroirs, céramique et textiles).\n\n• Aucun minimum de commande (No MOQ) : petites quantités test ou volumes grossistes\n• Tarifs directs atelier en EUR (€) et fabrication sur-mesure\n• Livraison porte-à-porte vers ${prospect.country}${skuNote}\n\nSouhaitez-vous recevoir notre catalogue PDF organisé par catégorie ?\n\nBien cordialement,\n${sig}`,
    };
  }
  return {
    subject: `Direct from Marrakech – ${brand}`,
    body: `Hello ${prospect.name} Team,\n\nWe love the curated selection at ${prospect.name}, especially your focus on ${cats}.\n\nWe are artisans based directly in Marrakech (${brand}), producing authentic handmade Moroccan crafts (wooden & zellige trays, natural fiber & brass lighting, handwoven straw bags, beldi furniture, mirrors, ceramics, and rugs).\n\n• No Minimum Order Quantity (No MOQ) — test small batches, order custom pieces, or scale to bulk wholesale\n• Direct Marrakech workshop pricing in EUR (€)\n• Door-to-door shipping to ${prospect.country}${skuNote}\n\nWould you like us to send our categorized PDF lookbook and EUR price sheet?\n\nWarm regards,\n${sig}`,
  };
}

export default function OutreachModal({
  prospect,
  selectedCatalogueItems,
  apiBase,
  artisanProfile,
  onClose,
  onMarkStage,
}) {
  const [lang, setLang] = useState(prospect.language || 'en');
  const [recipientEmail, setRecipientEmail] = useState(prospect.email || '');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);

  const loadPitch = async (targetLang) => {
    setLoading(true);
    try {
      const resp = await fetch(`${apiBase}/api/outreach/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prospect_name: prospect.name,
          country: prospect.country,
          language: targetLang,
          categories: prospect.categories || [],
          selected_skus: selectedCatalogueItems.map((i) => i.skus?.[0] || i.card_number),
          custom_focus: prospect.focus_notes || '',
        }),
      });
      if (resp.ok) {
        const data = await resp.json();
        setSubject(data.subject);
        setBody(data.body);
        setLoading(false);
        return;
      }
    } catch {
      // Fall back to local generator if backend is offline
    }
    const fallback = buildOfflinePitch(prospect, targetLang, selectedCatalogueItems, artisanProfile);
    setSubject(fallback.subject);
    setBody(fallback.body);
    setLoading(false);
  };

  useEffect(() => {
    loadPitch(lang);
  }, [lang, prospect.id]);

  const handleCopy = () => {
    navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(recipientEmail.trim())}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  const mailtoUrl = `mailto:${encodeURIComponent(recipientEmail.trim())}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  const cleanPhone = (prospect.phone || '').replace(/[^0-9]/g, '');
  const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(body)}`;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="glass-card"
        style={{ width: '100%', maxWidth: 680, maxHeight: '92vh', overflowY: 'auto', padding: 24 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <span className="badge badge-gold">NO-MOQ PITCH STUDIO</span>
              <span className="badge badge-sky">{prospect.country}</span>
            </div>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 800 }}>Outreach to {prospect.name}</h3>
          </div>
          <button className="btn-ghost" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 14, flexWrap: 'wrap' }}>
          <Languages size={16} color="#e6a15c" />
          <select
            className="input-dark"
            value={lang}
            onChange={(e) => setLang(e.target.value)}
            style={{ flex: '1 1 220px' }}
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
          {selectedCatalogueItems.length > 0 && (
            <span className="badge badge-emerald">
              <Sparkles size={12} /> {selectedCatalogueItems.length} Catalogue Pieces Linked
            </span>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: 10 }}>
            <div>
              <label style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>
                Recipient Email (optional)
              </label>
              <input
                type="email"
                className="input-dark"
                style={{ width: '100%' }}
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                placeholder="contact@boutique.com"
              />
            </div>
            <div>
              <label style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>
                Subject Line
              </label>
              <input
                type="text"
                className="input-dark"
                style={{ width: '100%' }}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </div>
          </div>

          <label style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', marginTop: 4 }}>
            Message Body {loading ? '(generating...)' : ''}
          </label>
          <textarea
            className="input-dark"
            rows={12}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            style={{ resize: 'vertical', lineHeight: 1.55 }}
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 18, flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn-secondary" onClick={handleCopy}>
              {copied ? <Check size={15} color="#10b981" /> : <Copy size={15} />}
              {copied ? 'Copied!' : 'Copy Pitch'}
            </button>
            <a href={gmailUrl} target="_blank" rel="noreferrer" className="btn-secondary" style={{ textDecoration: 'none' }}>
              <Mail size={15} /> Open in Gmail
            </a>
            <a href={mailtoUrl} className="btn-ghost" style={{ textDecoration: 'none', border: '1px solid var(--border-subtle)' }} title="Open default desktop mail app">
              Mail App
            </a>
            <a href={waUrl} target="_blank" rel="noreferrer" className="btn-secondary" style={{ textDecoration: 'none' }}>
              <MessageSquare size={15} /> WhatsApp
            </a>
          </div>

          <button
            className="btn-primary"
            onClick={() => {
              onMarkStage(prospect.id, selectedCatalogueItems.length > 0 ? 'Catalogue Sent' : 'Contacted');
              onClose();
            }}
          >
            <Send size={15} /> Mark as {selectedCatalogueItems.length > 0 ? 'Catalogue Sent' : 'Contacted'}
          </button>
        </div>
      </div>
    </div>
  );
}
