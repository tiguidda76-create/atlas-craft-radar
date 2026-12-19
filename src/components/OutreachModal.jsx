import React, { useState, useEffect } from 'react';
import {
  X, Copy, Check, Mail, MessageSquare, Sparkles, Languages, Send,
  Search, RefreshCw, Instagram, ExternalLink, ChevronRight, Zap, Smartphone
} from 'lucide-react';
import { buildSmartEmailHref, buildWhatsAppHref, isMobileDevice } from '../utils/outreachHelpers.js';

const LANGUAGES = [
  { code: 'fr', label: 'Français (FR / BE / CH)' },
  { code: 'en', label: 'English (UK / Nordics / EU)' },
  { code: 'es', label: 'Español (ES)' },
  { code: 'de', label: 'Deutsch (DE / CH / AT)' },
  { code: 'it', label: 'Italiano (IT)' },
  { code: 'nl', label: 'Nederlands (NL / BE)' },
];

const PITCH_ANGLES = [
  { id: 'no_moq', label: '🎁 No-MOQ Trial (Boutiques)' },
  { id: 'wholesale', label: '📦 Bulk Wholesale Margin' },
  { id: 'bespoke', label: '✨ Custom / Private Label' },
  { id: 'followup', label: '🔥 Short 3-Line Follow-Up' },
];

const CATALOGUE_URL = 'https://marrakech-collective-catalogue.vercel.app';

function buildAnglePitch(prospect, lang, angle, selectedItems, artisanProfile, siteHook) {
  const brand = artisanProfile?.brand || 'The Marrakech Collective';
  const wa = artisanProfile?.whatsapp || '+212 632 155 430';
  const em = artisanProfile?.email || 'tiguidda76@gmail.com';
  const cats = (prospect.categories || []).slice(0, 3).join(', ') || 'Moroccan handmade crafts';
  const hook = siteHook ? ` ("${siteHook.slice(0, 95)}")` : '';
  const skuNote =
    selectedItems.length > 0
      ? `\nSelected Pieces: ${selectedItems.slice(0, 5).map((i) => `${i.card_number} (${i.title_en})`).join(', ')}`
      : '';

  const trackedCatalogueUrl = prospect?.name
    ? `${CATALOGUE_URL}/?ref=${encodeURIComponent(prospect.name)}`
    : CATALOGUE_URL;
  const sig = `Hassan Tiguidda — ${brand} (Marrakech, Morocco)\nWhatsApp / Tel: ${wa} | Email: ${em}`;

  if (lang === 'fr') {
    if (angle === 'followup') {
      return {
        subject: `Re: Artisan à Marrakech – ${brand}`,
        body: `Bonjour l'équipe de ${prospect.name},\n\nJe me permets une courte relance au sujet de notre collection artisanale de Marrakech (sans aucun minimum de commande et expédition directe vers ${prospect.country}).\n\nVous pouvez découvrir notre catalogue ici : ${trackedCatalogueUrl}\n\nSouhaitez-vous que je vous envoie une sélection de 5 best-sellers avec tarifs EUR ?\n\nBien cordialement,\n${sig}`,
      };
    }
    if (angle === 'wholesale') {
      return {
        subject: `Tarifs Grossiste Marrakech – ${brand}`,
        body: `Bonjour l'équipe de ${prospect.name},\n\nNous suivons votre activité autour de ${cats}${hook} et souhaitons vous proposer un approvisionnement direct depuis notre atelier à Marrakech sans intermédiaires.\n\n• Prix direct atelier en EUR (€) permettant une marge boutique x2.5 à x3\n• Remises dégressives grossistes dès 20+ pièces (ou petits lots test sans minimum)\n• Expédition groupage / DHL porte-à-porte vers ${prospect.country}${skuNote}\n\nCatalogue : ${trackedCatalogueUrl}\n\nSeriez-vous ouverts à recevoir notre grille grossiste ?\n\nBien cordialement,\n${sig}`,
      };
    }
    if (angle === 'bespoke') {
      return {
        subject: `Créations Sur-Mesure Marrakech – ${brand}`,
        body: `Bonjour l'équipe de ${prospect.name},\n\nVotre univers autour de ${cats}${hook} correspond parfaitement au savoir-faire de notre atelier à Marrakech.\n\nNous réalisons des pièces uniques et séries exclusives sur-mesure (luminaires en doum, plateaux bois & zellige, miroirs raphia, vannerie, mobilier beldi) à vos dimensions et coloris — sans minimum de commande (No MOQ).${skuNote}\n\nDécouvrez nos pièces ici : ${trackedCatalogueUrl}\n\nPouvons-nous échanger sur votre prochaine collection ?\n\nBien cordialement,\n${sig}`,
      };
    }
    return {
      subject: `Artisan à Marrakech – ${brand}`,
      body: `Bonjour l'équipe de ${prospect.name},\n\nNous admirons beaucoup votre sélection autour de : ${cats}${hook}.\n\nBasés directement à Marrakech (${brand}), nous façonnons de l'artisanat marocain authentique fait main (luminaires en fibre naturelle, plateaux bois & zellige, vannerie & cabas, mobilier beldi, miroirs, céramique).\n\n• Aucun minimum de commande (No MOQ) : testez librement quelques pièces ou commandez en gros\n• Tarifs directs atelier en EUR (€) & livraison porte-à-porte vers ${prospect.country}${skuNote}\n\nCatalogue : ${trackedCatalogueUrl}\n\nSouhaitez-vous recevoir un devis échantillons ?\n\nBien cordialement,\n${sig}`,
    };
  }

  // English (and default for EN/DE/ES/IT/NL quick angles)
  if (angle === 'followup') {
    return {
      subject: `Re: Direct from Marrakech – ${brand}`,
      body: `Hello ${prospect.name} Team,\n\nQuick bump on my note below—we craft Moroccan homeware directly in Marrakech with No Minimum Order Quantity (No MOQ) and fast EUR shipping to ${prospect.country}.\n\nBrowse our catalogue here: ${trackedCatalogueUrl}\n\nHappy to send a tailored 5-piece sample quote if helpful!\n\nWarm regards,\n${sig}`,
    };
  }
  if (angle === 'wholesale') {
    return {
      subject: `Wholesale Direct from Marrakech – ${brand}`,
      body: `Hello ${prospect.name} Team,\n\nWe love your work in ${cats}${hook} and would love to become a direct Marrakech workshop partner for ${prospect.name}.\n\n• Direct workshop EUR pricing (strong 2.5x–3x European retail margins)\n• Volume discounts for wholesale bulk OR zero minimum (No MOQ) for trial batches\n• Reliable door-to-door shipping to ${prospect.country}${skuNote}\n\nExplore our catalogue here: ${trackedCatalogueUrl}\n\nWould you like our tiered wholesale sheet?\n\nWarm regards,\n${sig}`,
    };
  }
  if (angle === 'bespoke') {
    return {
      subject: `Custom Marrakech Craftsmanship – ${brand}`,
      body: `Hello ${prospect.name} Team,\n\nYour aesthetic around ${cats}${hook} aligns beautifully with our Marrakech artisan studio.\n\nWe produce custom-colored and bespoke-sized Moroccan pieces (doum lighting, zellige & wood trays, raffia mirrors, palm baskets, beldi furniture) with No Minimum Order Quantity (No MOQ) so you can launch exclusive capsule pieces easily.${skuNote}\n\nView our collection here: ${trackedCatalogueUrl}\n\nWould you be open to a quick WhatsApp or email chat?\n\nWarm regards,\n${sig}`,
    };
  }
  return {
    subject: `Direct from Marrakech – ${brand}`,
    body: `Hello ${prospect.name} Team,\n\nWe admire the curated collection at ${prospect.name}, especially your focus on ${cats}${hook}.\n\nWe are independent artisans based directly in Marrakech (${brand}), crafting authentic Moroccan homeware (natural fiber lighting, wooden & zellige trays, woven baskets, beldi furniture, mirrors & ceramics).\n\n• No Minimum Order Quantity (No MOQ) — test small trial batches or scale to bulk wholesale\n• Direct Marrakech workshop pricing in EUR (€) with door-to-door shipping to ${prospect.country}${skuNote}\n\nBrowse our catalogue: ${trackedCatalogueUrl}\n\nWould you like a quick sample quote?\n\nWarm regards,\n${sig}`,
  };
}

export default function OutreachModal({
  prospect,
  swarmQueue,
  swarmIndex,
  onSwarmNext,
  selectedCatalogueItems,
  apiBase,
  artisanProfile,
  onClose,
  onMarkStage,
  onMarkPitched,
  getPitchedInfo,
  onUpdateProspect,
}) {
  const [lang, setLang] = useState(prospect.language || 'en');
  const [angle, setAngle] = useState(
    (prospect.client_type || '').includes('Wholesaler') ? 'wholesale' : 'no_moq'
  );
  const [recipientEmail, setRecipientEmail] = useState(prospect.email || '');
  const [foundEmails, setFoundEmails] = useState([]);
  const [instagramUrl, setInstagramUrl] = useState(prospect.instagram || '');
  const [contactUrl, setContactUrl] = useState(prospect.website || '');
  const [siteHook, setSiteHook] = useState('');
  const [detectedCrafts, setDetectedCrafts] = useState([]);
  const [emailConfidence, setEmailConfidence] = useState('');
  const [hunting, setHunting] = useState(false);
  const [huntMsg, setHuntMsg] = useState('');

  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [copied, setCopied] = useState(false);

  // Sync state when prospect changes (e.g., advancing in Swarm Queue)
  useEffect(() => {
    setLang(prospect.language || 'en');
    setAngle((prospect.client_type || '').includes('Wholesaler') ? 'wholesale' : 'no_moq');
    setRecipientEmail(prospect.email || '');
    setFoundEmails(prospect.email ? [prospect.email] : []);
    setInstagramUrl(prospect.instagram || '');
    setContactUrl(prospect.website || '');
    setSiteHook('');
    setHuntMsg('');

    // Auto-hunt email & Instagram if missing and website exists!
    if (!prospect.email && prospect.website && !prospect.website.includes('google.com/maps') && !prospect.website.includes('instagram.com')) {
      runContactHunt(prospect.website, true);
    }
  }, [prospect.id]);

  // Regenerate pitch whenever lang / angle / siteHook / detectedCrafts changes
  useEffect(() => {
    const enrichedProspect = detectedCrafts.length
      ? { ...prospect, categories: detectedCrafts }
      : prospect;
    const p = buildAnglePitch(enrichedProspect, lang, angle, selectedCatalogueItems, artisanProfile, siteHook);
    setSubject(p.subject);
    setBody(p.body);
  }, [prospect.id, lang, angle, siteHook, detectedCrafts]);

  const runContactHunt = async (urlOverride = null, silent = false) => {
    const targetUrl = (urlOverride || prospect.website || '').trim();
    if (!targetUrl) {
      if (!silent) setHuntMsg('No website URL available for this prospect.');
      return;
    }
    setHunting(true);
    if (!silent) setHuntMsg('Scanning homepage & contact page for emails & Instagram...');
    try {
      const resp = await fetch(`${apiBase}/api/enrich/website`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ website: targetUrl }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.detail || 'Scan failed');

      if (data.all_emails?.length > 0) {
        setFoundEmails(data.all_emails);
        setRecipientEmail(data.email);
        setEmailConfidence(data.email_confidence || 'verified_public');
      } else {
        setEmailConfidence('none');
      }
      if (data.instagram) setInstagramUrl(data.instagram);
      if (data.contact_url) setContactUrl(data.contact_url);
      if (data.site_description) setSiteHook(data.site_description);
      if (data.detected_crafts?.length > 0) setDetectedCrafts(data.detected_crafts);

      // Persist discovered Email, IG & detected crafts back into CRM automatically
      if (onUpdateProspect && (data.email || data.instagram || data.detected_crafts?.length)) {
        onUpdateProspect(prospect.id, {
          ...(data.email ? { email: data.email } : {}),
          ...(data.instagram ? { instagram: data.instagram } : {}),
          ...(data.detected_crafts?.length ? { categories: data.detected_crafts } : {}),
        });
      }

      if (data.email) {
        const badge = data.email_confidence === 'verified_domain' ? 'Verified domain email' : 'Public email';
        setHuntMsg(`${badge}: ${data.email} (${data.pages_scanned || 1} pages scanned)${data.instagram ? ' + IG' : ''} — saved to CRM!`);
      } else if (data.instagram) {
        setHuntMsg(`Scanned ${data.pages_scanned || 1} pages: no public email published — use Contact Form, IG DM, or WhatsApp below!`);
      } else {
        setHuntMsg(`Scanned ${data.pages_scanned || 1} pages: no public email found — use Contact Form or WhatsApp below.`);
      }
    } catch (err) {
      if (!silent) setHuntMsg(`Could not scan site (${err.message}).`);
    } finally {
      setHunting(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const mobile = isMobileDevice();
  const hasEmail = Boolean(recipientEmail.trim());
  const smartEmailUrl = buildSmartEmailHref({ to: recipientEmail.trim(), subject, body });
  const appMailtoUrl = buildSmartEmailHref({ to: recipientEmail.trim(), subject, body, forceMailto: true });
  const waUrl = buildWhatsAppHref({ phone: prospect.phone, body });
  const inSwarm = Array.isArray(swarmQueue) && swarmQueue.length > 1;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="glass-card"
        style={{ width: '100%', maxWidth: 740, maxHeight: '94vh', overflowY: 'auto', padding: 24 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
              {inSwarm ? (
                <span className="badge badge-emerald">
                  <Zap size={12} /> PITCH SWARM · {swarmIndex + 1} / {swarmQueue.length}
                </span>
              ) : (
                <span className="badge badge-gold">10X POWER PITCH STUDIO</span>
              )}
              <span className="badge badge-sky">{prospect.country}</span>
              {selectedCatalogueItems.length > 0 && (
                <span className="badge badge-purple">{selectedCatalogueItems.length} Catalogue Pieces Linked</span>
              )}
            </div>
            <h3 style={{ fontSize: '1.22rem', fontWeight: 800 }}>Outreach to {prospect.name}</h3>
            {getPitchedInfo && getPitchedInfo(prospect) && (
              <div style={{ marginTop: 4, fontSize: '0.76rem', color: '#6ee7b7', fontWeight: 700 }}>
                ✓ Already pitched via {getPitchedInfo(prospect).channel} — avoid duplicate unless following up!
              </div>
            )}
          </div>
          <button className="btn-ghost" onClick={onClose}><X size={18} /></button>
        </div>

        {/* Pitch Angle Selector */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
          {PITCH_ANGLES.map((a) => (
            <button
              key={a.id}
              onClick={() => setAngle(a.id)}
              style={{
                padding: '6px 11px',
                borderRadius: 999,
                border: angle === a.id ? '1px solid var(--gold)' : '1px solid var(--border-subtle)',
                background: angle === a.id ? 'rgba(230,161,92,0.2)' : 'rgba(255,255,255,0.03)',
                color: angle === a.id ? 'var(--gold-light)' : 'var(--text-secondary)',
                fontSize: '0.76rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {a.label}
            </button>
          ))}
        </div>

        {/* Language + Auto Contact Hunter */}
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12, flexWrap: 'wrap' }}>
          <Languages size={15} color="#e6a15c" />
          <select className="input-dark" value={lang} onChange={(e) => setLang(e.target.value)} style={{ flex: '1 1 200px' }}>
            {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
          </select>
          {prospect.website && (
            <button
              type="button"
              className="btn-secondary"
              disabled={hunting}
              onClick={() => runContactHunt(null, false)}
              style={{ borderColor: 'rgba(56,189,248,0.45)', color: '#7dd3fc' }}
            >
              {hunting ? <RefreshCw size={14} className="spin" /> : <Search size={14} />}
              {hunting ? 'Hunting Contact...' : 'Auto-Find Email & IG'}
            </button>
          )}
        </div>

        {huntMsg && (
          <div style={{ marginBottom: 10, fontSize: '0.79rem', color: recipientEmail ? '#6ee7b7' : '#fcd34d' }}>
            {huntMsg}
          </div>
        )}

        {foundEmails.length > 1 && (
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
            <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>Emails found:</span>
            {foundEmails.map((em) => (
              <button
                key={em}
                type="button"
                className={`badge ${recipientEmail === em ? 'badge-emerald' : 'badge-muted'}`}
                style={{ cursor: 'pointer' }}
                onClick={() => setRecipientEmail(em)}
              >
                {em}
              </button>
            ))}
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.35fr', gap: 10 }}>
            <div>
              <label style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>
                Recipient Email {recipientEmail ? '✓' : '(auto-hunting or enter manually)'}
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
              <label style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>
                Short Subject Line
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

          <textarea
            className="input-dark"
            rows={11}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            style={{ resize: 'vertical', lineHeight: 1.55 }}
          />
        </div>

        {/* Multi-Channel Launch Bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
            <button className="btn-secondary" style={{ padding: '7px 12px' }} onClick={handleCopy}>
              {copied ? <Check size={14} color="#10b981" /> : <Copy size={14} />}
              {copied ? 'Copied!' : 'Copy'}
            </button>
            {hasEmail ? (
              <>
                <a
                  href={smartEmailUrl}
                  target={mobile ? undefined : '_blank'}
                  rel={mobile ? undefined : 'noreferrer'}
                  onClick={() => onMarkPitched && onMarkPitched(prospect, 'Gmail')}
                  className="btn-secondary"
                  style={{ padding: '7px 12px', textDecoration: 'none', borderColor: 'rgba(56,189,248,0.55)', color: '#7dd3fc' }}
                  title={mobile ? `Opens native Gmail / Mail App to ${recipientEmail}` : `Opens Gmail Web Compose to ${recipientEmail}`}
                >
                  <Mail size={14} /> {mobile ? 'Open Gmail App ✓' : 'Open Gmail ✓'}
                </a>
                {!mobile && (
                  <a
                    href={appMailtoUrl}
                    onClick={() => onMarkPitched && onMarkPitched(prospect, 'Email App')}
                    className="btn-ghost"
                    style={{ padding: '7px 10px', textDecoration: 'none', border: '1px solid var(--border-subtle)', fontSize: '0.75rem' }}
                    title="Open native Mail / Gmail App (mailto:)"
                  >
                    <Smartphone size={13} /> App
                  </a>
                )}
              </>
            ) : (
              <button
                type="button"
                disabled={hunting}
                onClick={() => runContactHunt(null, false)}
                className="btn-secondary"
                style={{ padding: '7px 12px', borderColor: 'rgba(230,161,92,0.5)', color: '#fcd34d' }}
                title="Recipient email is empty — click to hunt website or enter an email above"
              >
                {hunting ? <RefreshCw size={14} className="spin" /> : <Search size={14} />}
                {hunting ? 'Finding Email...' : 'Find Email First'}
              </button>
            )}
            <a
              href={waUrl}
              target="_blank"
              rel="noreferrer"
              onClick={() => onMarkPitched && onMarkPitched(prospect, 'WhatsApp')}
              className="btn-secondary"
              style={{ padding: '7px 12px', textDecoration: 'none', borderColor: 'rgba(16,185,129,0.45)', color: '#6ee7b7' }}
            >
              <MessageSquare size={14} /> WhatsApp
            </a>
            {instagramUrl && (
              <a
                href={instagramUrl}
                target="_blank"
                rel="noreferrer"
                onClick={() => {
                  navigator.clipboard?.writeText(body);
                  onMarkPitched && onMarkPitched(prospect, 'IG DM');
                }}
                className="btn-secondary"
                style={{ padding: '7px 12px', textDecoration: 'none', borderColor: 'rgba(192,132,252,0.45)', color: '#d8b4fe' }}
                title="Copies pitch & opens their Instagram profile to DM"
              >
                <Instagram size={14} /> IG DM
              </a>
            )}
            {contactUrl && !hasEmail && (
              <a
                href={contactUrl}
                target="_blank"
                rel="noreferrer"
                onClick={() => {
                  navigator.clipboard?.writeText(body);
                  onMarkPitched && onMarkPitched(prospect, 'Contact Form');
                }}
                className="btn-secondary"
                style={{ padding: '7px 12px', textDecoration: 'none', borderColor: 'rgba(56,189,248,0.45)', color: '#7dd3fc' }}
                title="Copies pitch & opens website Contact Form"
              >
                <ExternalLink size={13} /> Contact Form
              </a>
            )}
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            {inSwarm && swarmIndex + 1 < swarmQueue.length ? (
              <button
                className="btn-primary"
                onClick={() => {
                  onMarkStage(prospect.id, selectedCatalogueItems.length > 0 ? 'Catalogue Sent' : 'Contacted');
                  onSwarmNext();
                }}
              >
                Mark Sent & Next ({swarmIndex + 2}/{swarmQueue.length}) <ChevronRight size={15} />
              </button>
            ) : (
              <button
                className="btn-primary"
                onClick={() => {
                  onMarkStage(prospect.id, selectedCatalogueItems.length > 0 ? 'Catalogue Sent' : 'Contacted');
                  onClose();
                }}
              >
                <Send size={14} /> Mark as {selectedCatalogueItems.length > 0 ? 'Catalogue Sent' : 'Contacted'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
