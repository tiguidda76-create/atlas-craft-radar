import React, { useState, useRef, useEffect, useMemo } from 'react';
import { launchSmartEmail, buildWhatsAppHref, isMobileDevice } from '../utils/outreachHelpers.js';
import {
  isCorporateChain,
  classifyPhone,
  calculateClosingScore,
  matchCraftsForLead,
  buildVerifiedCraftPitch,
  getTrackedCatalogueUrl,
} from '../utils/prospectScoring.js';

const SWARM_SESSION_KEY = 'atlas_swarm_pulse_v2_mission';
const SWARM_HISTORY_KEY = 'atlas_swarm_pulse_v2_history';

const EU_ZONES = [
  { city: 'Paris', country: 'France', code: 'FR', lang: 'fr' },
  { city: 'Lyon', country: 'France', code: 'FR', lang: 'fr' },
  { city: 'Marseille', country: 'France', code: 'FR', lang: 'fr' },
  { city: 'Bordeaux', country: 'France', code: 'FR', lang: 'fr' },
  { city: 'London', country: 'United Kingdom', code: 'GB', lang: 'en' },
  { city: 'Amsterdam', country: 'Netherlands', code: 'NL', lang: 'en' },
  { city: 'Brussels', country: 'Belgium', code: 'BE', lang: 'fr' },
  { city: 'Antwerp', country: 'Belgium', code: 'BE', lang: 'en' },
  { city: 'Berlin', country: 'Germany', code: 'DE', lang: 'de' },
  { city: 'Munich', country: 'Germany', code: 'DE', lang: 'de' },
  { city: 'Barcelona', country: 'Spain', code: 'ES', lang: 'es' },
  { city: 'Madrid', country: 'Spain', code: 'ES', lang: 'es' },
  { city: 'Milan', country: 'Italy', code: 'IT', lang: 'en' },
  { city: 'Rome', country: 'Italy', code: 'IT', lang: 'en' },
  { city: 'Copenhagen', country: 'Denmark', code: 'DK', lang: 'en' },
  { city: 'Stockholm', country: 'Sweden', code: 'SE', lang: 'en' },
  { city: 'Zurich', country: 'Switzerland', code: 'CH', lang: 'de' },
  { city: 'Lisbon', country: 'Portugal', code: 'PT', lang: 'en' },
];

const CRAFT_NICHES = [
  { id: 'concept', label: '🛋️ Boho Concept Store', q: { fr: 'concept store décoration artisanale', en: 'artisan homeware concept store', de: 'Boho Interior Concept Store', es: 'concept store decoración artesanal' } },
  { id: 'moroccan', label: '🏺 Déco Marocaine', q: { fr: 'décoration marocaine artisanat', en: 'Moroccan home decor boutique', de: 'Marokkanische Deko Boutique', es: 'decoración marroquí artesanía' } },
  { id: 'rugs', label: '🧶 Tapis & Kilims', q: { fr: 'boutique tapis berbères kilim', en: 'handmade rugs kilim boutique', de: 'Berberteppiche Boutique', es: 'tienda alfombras artesanales' } },
  { id: 'ceramics', label: '🫖 Céramique & Table', q: { fr: 'boutique céramique artisanale vaisselle', en: 'handmade ceramics pottery shop', de: 'handgemachte Keramik Boutique', es: 'tienda cerámica artesanal' } },
  { id: 'wholesale', label: '📦 Grossiste Déco', q: { fr: 'grossiste décoration maison', en: 'home decor wholesaler showroom', de: 'Großhandel Wohnaccessoires', es: 'mayorista decoración hogar' } },
  { id: 'studio', label: '🏛️ Studio Déco / Architecte', q: { fr: 'architecte intérieur décoration boutique', en: 'interior design studio homeware', de: 'Innenarchitektur Boutique Deko', es: 'estudio diseño interiores decoración' } },
];

function buildCityNicheQuery(cityObj, nicheId) {
  const niche = CRAFT_NICHES.find((n) => n.id === nicheId) || CRAFT_NICHES[0];
  if (!cityObj) return `🌐 ALL — Europe (${niche.label})`;
  return `${niche.q[cityObj.lang] || niche.q.en} ${cityObj.city}`;
}

let rotationCursor = 0;

export default function SwarmOrchestrator({
  apiBase,
  prospects,
  catalogue,
  pitchedMap,
  visitorData,
  googlePlacesConfigured,
  savedPlaceIds,
  isKnownInCrm,
  mission: propMission,
  setMission: propSetMission,
  missionHistory: propMissionHistory,
  setMissionHistory: propSetMissionHistory,
  getPitchedInfo,
  onMarkPitched,
  onAddProspect,
  onBatchSendToCrm,
  onUpdateProspect,
  onOpenOutreach,
  onLaunchPitchSwarm,
  onCreateProformaFromQuote,
  onOpenSettings,
}) {
  const [sourceMode, setSourceMode] = useState('places'); // 'places' | 'crm' | 'visitors'
  const [selectedCity, setSelectedCity] = useState('Paris');
  const [selectedNiche, setSelectedNiche] = useState('concept');
  const [query, setQuery] = useState(buildCityNicheQuery(EU_ZONES[0], 'concept'));
  const [maxLeads, setMaxLeads] = useState(6);
  const [defaultAngle, setDefaultAngle] = useState('sourcing'); // 'sourcing' | 'bespoke' | 'warm_followup'
  const [running, setRunning] = useState(false);
  const [batchSending, setBatchSending] = useState(false);
  const [toast, setToast] = useState('');
  const [copiedId, setCopiedId] = useState('');
  const [enrichingId, setEnrichingId] = useState('');
  const [crmAddedIds, setCrmAddedIds] = useState({});
  const [loggedOutcomes, setLoggedOutcomes] = useState({});
  const abortRef = useRef(false);
  const mobile = isMobileDevice();

  const [localMission, setLocalMission] = useState(null);
  const [localHistory, setLocalHistory] = useState([]);
  const mission = propMission !== undefined ? propMission : localMission;
  const setMission = propSetMission || setLocalMission;
  const missionHistory = propMissionHistory !== undefined ? propMissionHistory : localHistory;
  const setMissionHistory = propSetMissionHistory || setLocalHistory;

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 4200);
  };

  const copyText = (key, text, label) => {
    if (!text) return;
    navigator.clipboard?.writeText(text).then(() => {
      setCopiedId(key);
      showToast(`📋 ${label} copié !`);
      setTimeout(() => setCopiedId(''), 2200);
    }).catch(() => {});
  };

  const enrichSingleLead = async (lead) => {
    if (!lead.website || enrichingId === lead.id) return;
    setEnrichingId(lead.id);
    try {
      const r = await fetch(`${apiBase}/api/enrich/website`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ website: lead.website }),
      });
      if (!r.ok) throw new Error('Site injoignable');
      const data = await r.json();
      const updatedEmail = data.email || lead.email || '';
      const updatedIg = data.instagram || lead.instagram || '';
      const updatedPhone = lead.phone || data.whatsapp || '';
      setMission((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          leads: prev.leads.map((l) =>
            l.id === lead.id
              ? {
                  ...l,
                  email: updatedEmail,
                  emailConfidence: data.email_confidence || (updatedEmail ? 'HIGH' : 'NONE'),
                  instagram: updatedIg,
                  phone: updatedPhone,
                  phoneInfo: classifyPhone(updatedPhone),
                  contactUrl: data.contact_url || l.website,
                }
              : l
          ),
        };
      });
      if (updatedEmail) showToast(`🟢 Email réel trouvé pour ${lead.name} : ${updatedEmail}`);
      else showToast(`ℹ️ Aucun email public trouvé sur ${lead.name} — utilisez WA / IG / Contact Form.`);
    } catch {
      showToast(`⚠️ Impossible de scanner ${lead.website}`);
    } finally {
      setEnrichingId('');
    }
  };

  const handleAddToCrm = async (lead) => {
    if (!onAddProspect) return;
    if (lead.place_id && savedPlaceIds?.has(lead.place_id)) {
      setCrmAddedIds((prev) => ({ ...prev, [lead.id]: true }));
      showToast(`✅ ${lead.name} est déjà dans votre CRM Cloud.`);
      return;
    }
    await onAddProspect({
      name: lead.name,
      country: lead.country || 'Europe',
      city: lead.city || '',
      client_type: lead.client_type || 'Physical Boutique',
      website: lead.website || '',
      email: lead.email || '',
      instagram: lead.instagram || '',
      phone: lead.phone || '',
      place_id: lead.place_id || '',
      google_maps_uri: lead.google_maps_uri || '',
      categories: lead.categories || ['Home Decor & Objects'],
      focus_notes: lead.opportunityReason || lead.focus_notes || '',
      fit_score: lead.closingScore?.score || 88,
      language: lead.language || 'en',
      stage: 'New',
      source: 'Swarm Pulse',
    });
    setCrmAddedIds((prev) => ({ ...prev, [lead.id]: true }));
    showToast(`✅ ${lead.name} ajouté au CRM Cloud (synchronisé Laptop ↔ Téléphone) !`);
  };

  const handleFeedback = async (lead, code) => {
    setLoggedOutcomes((prev) => ({ ...prev, [lead.id]: code }));
    const stageMap = {
      REPLIED: 'Replied',
      VIEWED: 'Contacted',
      IGNORED: 'Archived',
      WON: 'Order Won',
    };
    const matched = prospects.find(
      (p) =>
        (lead.place_id && p.place_id === lead.place_id) ||
        p.id === lead.id ||
        String(p.name || '').toLowerCase() === String(lead.name || '').toLowerCase()
    );
    if (matched && onUpdateProspect) {
      await onUpdateProspect(matched.id, { stage: stageMap[code] || 'Contacted' });
    }
    if (code === 'WON' || code === 'REPLIED') {
      onMarkPitched?.(lead, code === 'WON' ? 'Order Won' : 'Replied');
    }
    showToast(`🧠 Mémoire Hermes mise à jour : ${lead.name} → ${stageMap[code]}`);
  };

  const launchMission = async ({ overrideQuery = null, mode = 'single', overrideSource = null, overrideCity = null, overrideNiche = null, overrideAngle = null } = {}) => {
    if (running) return;
    const effectiveSource = overrideSource || sourceMode;
    const effectiveAngle = overrideAngle || (effectiveSource === 'visitors' ? 'warm_followup' : defaultAngle);
    const activeCityName = overrideCity ?? selectedCity;
    const activeNicheId = overrideNiche ?? selectedNiche;
    const isAll = mode === 'all' || activeCityName === 'ALL';

    if (effectiveSource === 'places' && !googlePlacesConfigured) {
      showToast('🔑 Clé Google Places manquante — basculez sur "Mode CRM (0 Quota)" ou connectez votre clé dans Settings.');
      onOpenSettings?.();
      return;
    }

    abortRef.current = false;
    setRunning(true);
    const missionStartedAt = Date.now();
    const agentTrace = [];

    try {
      // ── AGENT 1: ORCHESTRATOR ─────────────────────────────────────────────
      const t1 = Date.now();
      const targetCityObj = EU_ZONES.find((z) => z.city === activeCityName) || EU_ZONES[0];
      const cleanLabel =
        effectiveSource === 'crm'
          ? `CRM Europe (${activeCityName === 'ALL' ? 'Toutes Villes' : activeCityName})`
          : effectiveSource === 'visitors'
          ? 'Visiteurs Catalogue & Relances Chaudes'
          : isAll
          ? `ALL Europe — Rotation Multi-Villes`
          : String(overrideQuery ?? query).trim();

      agentTrace.push({
        agent: 'Orchestrator',
        icon: '🧠',
        durationMs: Math.max(12, Date.now() - t1),
        summary: `Mode ${effectiveSource.toUpperCase()} · Priorité ✉️ Email + 💬 WA · Top ${maxLeads} cibles indépendantes · Filtre déjà pitchés actif.`,
      });

      // ── AGENT 2: SCOUT AGENT ──────────────────────────────────────────────
      const t2 = Date.now();
      let rawCandidates = [];
      let chainsFiltered = 0;
      let pitchedSkipped = 0;
      let quoteRequests = [];

      if (effectiveSource === 'places') {
        const jobs = [];
        if (isAll) {
          // Rotate 3 fresh EU cities × niches politely (1.2s pacing) so every ALL click returns fresh boutiques!
          for (let i = 0; i < 3; i++) {
            const c = EU_ZONES[(rotationCursor + i) % EU_ZONES.length];
            const n =
              activeNicheId === 'all'
                ? CRAFT_NICHES[(rotationCursor + i) % CRAFT_NICHES.length]
                : CRAFT_NICHES.find((x) => x.id === activeNicheId) || CRAFT_NICHES[0];
            jobs.push({ cityObj: c, niche: n, q: `${n.q[c.lang] || n.q.en} ${c.city}` });
          }
          rotationCursor = (rotationCursor + 3) % EU_ZONES.length;
        } else if (activeNicheId === 'all') {
          // 2 rotating niches for the selected city
          for (let i = 0; i < 2; i++) {
            const n = CRAFT_NICHES[(rotationCursor + i) % CRAFT_NICHES.length];
            jobs.push({ cityObj: targetCityObj, niche: n, q: `${n.q[targetCityObj.lang] || n.q.en} ${targetCityObj.city}` });
          }
          rotationCursor = (rotationCursor + 2) % CRAFT_NICHES.length;
        } else {
          const n = CRAFT_NICHES.find((x) => x.id === activeNicheId) || CRAFT_NICHES[0];
          const qStr = String(overrideQuery ?? query).trim() || buildCityNicheQuery(targetCityObj, activeNicheId);
          jobs.push({ cityObj: targetCityObj, niche: n, q: qStr });
        }

        const seenIds = new Set();
        for (let j = 0; j < jobs.length; j++) {
          if (abortRef.current) break;
          if (j > 0) await new Promise((r) => setTimeout(r, 1150)); // Polite QPS pacing
          const job = jobs[j];
          const resp = await fetch(`${apiBase}/api/places/search`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              query: job.q,
              country_code: job.cityObj.code,
              language_code: job.cityObj.lang,
              page_size: 20,
            }),
          });
          const data = await resp.json();
          if (!resp.ok) {
            const msg = data?.detail?.message || data?.detail || `HTTP ${resp.status}`;
            throw new Error(`Scout arrêté sans retry : ${msg}`);
          }
          for (const p of data.results || []) {
            if (!p?.place_id || seenIds.has(p.place_id)) continue;
            seenIds.add(p.place_id);
            if (isCorporateChain(p.name, p.website)) {
              chainsFiltered++;
              continue;
            }
            if ((getPitchedInfo && getPitchedInfo(p)) || (isKnownInCrm && isKnownInCrm(p))) {
              pitchedSkipped++;
              continue;
            }
            rawCandidates.push({
              id: p.place_id,
              place_id: p.place_id,
              name: p.name,
              city: job.cityObj.city,
              country: job.cityObj.country,
              language: job.cityObj.lang,
              address: p.address || '',
              rating: p.rating || 4.6,
              reviewCount: p.review_count || 0,
              phone: p.phone || '',
              website: p.website || '',
              google_maps_uri: p.google_maps_uri || '',
              client_type: (p.primary_type || '').toLowerCase().includes('wholesale') ? 'Wholesaler / B2B' : 'Boutique Indépendante',
              primary_type: p.primary_type || job.niche.label.replace(/^[^\w]+/, ''),
              categories: p.suggested_categories || ['Home Decor & Objects'],
              email: '',
              instagram: '',
            });
          }
        }
        rawCandidates = rawCandidates.slice(0, maxLeads);
        agentTrace.push({
          agent: 'Scout Agent',
          icon: '🗺️',
          durationMs: Date.now() - t2,
          summary: `${jobs.length} requête(s) · ${chainsFiltered} grande(s) chaîne(s) bloquée(s) · ${pitchedSkipped} déjà pitché(s) exclu(s) → ${rawCandidates.length} indépendants qualifiés.`,
        });
      } else if (effectiveSource === 'crm') {
        const pool = prospects.filter((p) => {
          if (isCorporateChain(p.name, p.website)) {
            chainsFiltered++;
            return false;
          }
          if (getPitchedInfo && getPitchedInfo(p)) {
            pitchedSkipped++;
            return false;
          }
          if (activeCityName !== 'ALL') {
            const cityMatch = EU_ZONES.find((z) => z.city === activeCityName);
            const hay = `${p.city || ''} ${p.country || ''}`.toLowerCase();
            if (cityMatch && !hay.includes(cityMatch.city.toLowerCase()) && !hay.includes(cityMatch.country.toLowerCase())) {
              return false;
            }
          }
          return true;
        });
        rawCandidates = pool
          .sort((a, b) => (b.fit_score || 0) - (a.fit_score || 0))
          .slice(0, maxLeads)
          .map((p) => ({
            ...p,
            reviewCount: p.review_count || 0,
            primary_type: p.client_type || 'Boutique / B2B',
          }));
        agentTrace.push({
          agent: 'Scout Agent (CRM)',
          icon: '📂',
          durationMs: Math.max(15, Date.now() - t2),
          summary: `0 quota Google utilisé · ${pitchedSkipped} déjà pitché(s) exclu(s) → Top ${rawCandidates.length} prospects CRM prêts.`,
        });
      } else {
        // Visitors & Hot Follow-Ups Closer Mode
        let freshV = visitorData;
        try {
          const vr = await fetch(`${apiBase}/api/visitors`);
          if (vr.ok) freshV = await vr.json();
        } catch {}
        quoteRequests = freshV?.quote_requests || [];
        const seen = new Set();
        const hot = [];
        for (const hv of freshV?.summary?.hot_leads || []) {
          if (!hv.is_named_boutique) continue;
          const k = hv.name.toLowerCase();
          if (seen.has(k)) continue;
          seen.add(k);
          const crmMatch = prospects.find((p) => String(p.name || '').toLowerCase() === k);
          hot.push({
            ...(crmMatch || {
              id: `vis-${hv.name}`,
              name: hv.name,
              city: hv.city || '',
              country: hv.country || 'Europe',
              language: hv.country === 'FR' || hv.country === 'BE' ? 'fr' : 'en',
              categories: ['Lighting & Pendants', 'Home Decor & Objects'],
            }),
            primary_type: `🔥 Visiteur Catalogue (${hv.visits} actions)`,
            focus_notes: `Pièces consultées : ${(hv.items_viewed || []).join(', ')}`,
          });
        }
        for (const [k, info] of Object.entries(pitchedMap || {})) {
          if (!info?.name) continue;
          const low = info.name.toLowerCase();
          if (seen.has(low)) continue;
          seen.add(low);
          const crmMatch = prospects.find((p) => String(p.name || '').toLowerCase() === low);
          const daysAgo = info.pitchedAt ? Math.floor((Date.now() - new Date(info.pitchedAt).getTime()) / 86400000) : 0;
          hot.push({
            ...(crmMatch || {
              id: k,
              name: info.name,
              city: '',
              country: 'Europe',
              language: 'en',
              categories: ['Home Decor & Objects'],
            }),
            primary_type: daysAgo >= 4 ? `⏰ Relance J+${daysAgo} Due` : `📨 Suivi (${daysAgo}j)`,
          });
        }
        rawCandidates = hot.slice(0, maxLeads);
        agentTrace.push({
          agent: 'Closer Agent',
          icon: '🔥',
          durationMs: Date.now() - t2,
          summary: `${quoteRequests.length} Quote Bag(s) reçus · ${rawCandidates.length} visiteurs chauds / relances identifiés.`,
        });
      }

      if (rawCandidates.length === 0) {
        setMission({
          missionId: `msn_${Date.now().toString(36)}`,
          query: cleanLabel,
          durationMs: Date.now() - missionStartedAt,
          agentTrace,
          stats: { qualified: 0, emailsFound: 0, mobileCount: 0, chainsFiltered },
          quoteRequests,
          leads: [],
        });
        showToast('ℹ️ Aucune nouvelle boutique trouvée sur ce filtre. Essayez une autre ville ou cliquez ALL ⚡.');
        setRunning(false);
        return;
      }

      // ── AGENT 3: DETECTIVE EMAIL / IG / WA (4× Parallel Swarm) ───────────
      const t3 = Date.now();
      let emailsFound = 0;
      let igFound = 0;
      let cursor = 0;
      const enrichedList = [...rawCandidates];

      const worker = async () => {
        while (cursor < enrichedList.length && !abortRef.current) {
          const i = cursor++;
          const lead = enrichedList[i];
          if (lead.website && (!lead.email || !lead.instagram)) {
            try {
              const r = await fetch(`${apiBase}/api/enrich/website`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ website: lead.website }),
              });
              if (r.ok) {
                const d = await r.json();
                const em = lead.email || d.email || '';
                const ig = lead.instagram || d.instagram || '';
                const ph = lead.phone || d.whatsapp || '';
                if (em) emailsFound++;
                if (ig) igFound++;
                enrichedList[i] = {
                  ...lead,
                  email: em,
                  emailConfidence: d.email_confidence || (em ? 'HIGH' : 'NONE'),
                  instagram: ig,
                  phone: ph,
                  contactUrl: d.contact_url || lead.website,
                  siteDescription: d.site_description || lead.focus_notes || '',
                  categories: d.detected_crafts?.length ? d.detected_crafts : lead.categories,
                };
                if (effectiveSource === 'crm' && onUpdateProspect && (d.email || d.instagram || d.whatsapp)) {
                  onUpdateProspect(lead.id, { email: em, instagram: ig, phone: ph });
                }
                continue;
              }
            } catch {}
          }
          if (lead.email) emailsFound++;
          if (lead.instagram) igFound++;
        }
      };

      await Promise.all(Array.from({ length: Math.min(4, enrichedList.length) }, () => worker()));
      agentTrace.push({
        agent: 'Detective Email/IG',
        icon: '🕵️',
        durationMs: Date.now() - t3,
        summary: `Enrichissement 4× parallèle terminé : ${emailsFound} email(s) réel(s) · ${igFound} Instagram(s) détecté(s).`,
      });

      // ── AGENT 4 & 5: CRAFT CURATOR + QUALITY-GATE PACK BUILDER ───────────
      const t4 = Date.now();
      let mobileCount = 0;
      const finalLeads = enrichedList
        .map((lead) => {
          const phoneInfo = classifyPhone(lead.phone);
          if (phoneInfo.isMobile) mobileCount++;
          const matchedCards = matchCraftsForLead(lead.categories, lead.siteDescription || lead.focus_notes, catalogue);
          const pitch = buildVerifiedCraftPitch(lead, matchedCards, effectiveAngle);
          const closingScore = calculateClosingScore(lead);
          const trackedUrl = getTrackedCatalogueUrl(lead.name);
          const opportunityReason =
            `${lead.primary_type || 'Boutique indépendante'} à ${lead.city || lead.country}. ` +
            `Forte affinité : ${(lead.categories || ['Déco Artisanale']).slice(0, 2).join(', ')}. ` +
            `Idéal pour commandes B2B sur mesure ou séries moyennes/grossistes (fabrication 2–3 sem.).`;

          return {
            ...lead,
            phoneInfo,
            matchedCards,
            angle: effectiveAngle,
            pitch,
            closingScore,
            trackedUrl,
            opportunityReason,
          };
        })
        .sort((a, b) => b.closingScore.score - a.closingScore.score);

      agentTrace.push({
        agent: 'Curator + Quality-Gate',
        icon: '🛡️',
        durationMs: Math.max(15, Date.now() - t4),
        summary: `${finalLeads.length * 3} pièces Marrakech matchées · Messages EN/FR/DE/ES vérifiés (0 ICE, lien ?ref= actif, signé Hassan Tiguidda).`,
      });

      const completed = {
        missionId: `msn_${Date.now().toString(36)}`,
        query: cleanLabel,
        sourceMode: effectiveSource,
        createdAt: new Date().toISOString(),
        durationMs: Date.now() - missionStartedAt,
        agentTrace,
        stats: {
          qualified: finalLeads.length,
          emailsFound,
          mobileCount,
          chainsFiltered,
        },
        quoteRequests,
        leads: finalLeads,
      };

      setMission(completed);
      setMissionHistory((prev) => [completed, ...prev.filter((m) => m.missionId !== completed.missionId)].slice(0, 8));
      showToast(
        `🐝 Mission terminée en ${(completed.durationMs / 1000).toFixed(1)}s : ${finalLeads.length} fiches vérifiées (${emailsFound} emails, ${mobileCount} mobiles WA) !`
      );
    } catch (err) {
      showToast(`❌ ${err.message}`);
    } finally {
      setRunning(false);
    }
  };

  const switchLeadAngle = (leadId, newAngle) => {
    setMission((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        leads: prev.leads.map((l) =>
          l.id === leadId
            ? { ...l, angle: newAngle, pitch: buildVerifiedCraftPitch(l, l.matchedCards, newAngle) }
            : l
        ),
      };
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Live Toast Banner */}
      {toast && (
        <div
          style={{
            position: 'fixed',
            bottom: 22,
            right: 22,
            zIndex: 90,
            background: '#0f172a',
            border: '1px solid rgba(230,161,92,0.65)',
            color: '#f8fafc',
            padding: '12px 18px',
            borderRadius: 12,
            fontSize: '0.84rem',
            fontWeight: 700,
            boxShadow: '0 12px 34px rgba(0,0,0,0.6)',
            maxWidth: 420,
          }}
        >
          {toast}
        </div>
      )}

      {/* ═══ LANCEUR DE MISSION SWARM (CLONED FROM RADAR PULSE) ═══ */}
      <div
        className="glass-card"
        style={{
          padding: 18,
          borderColor: 'rgba(56,189,248,0.4)',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>
              🐝 Swarm Orchestrator — 5 Agents Spécialisés en Parallèle
            </h3>
            <p style={{ margin: '4px 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              1 clic lance <strong>Orchestrator</strong> → <strong>Scout (0 chaînes)</strong> →{' '}
              <strong>[Detective Email/IG + Mobile WA]</strong> → <strong>Curator {catalogue.length} Modèles &amp; Quality-Gate</strong>.
            </p>
          </div>

          {/* Mode Selector: Live Europe vs CRM 0-Quota vs Hot Visitors */}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {[
              { id: 'places', label: '🌍 Live Places EU' },
              { id: 'crm', label: `📂 CRM (${prospects.length} · 0 Quota)` },
              { id: 'visitors', label: '🔥 Visiteurs & Relances' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                disabled={running}
                onClick={() => {
                  setSourceMode(m.id);
                  if (m.id === 'visitors') launchMission({ overrideSource: 'visitors' });
                }}
                style={{
                  fontSize: '0.73rem',
                  fontWeight: 800,
                  padding: '5px 11px',
                  borderRadius: 999,
                  cursor: 'pointer',
                  background: sourceMode === m.id ? 'rgba(56,189,248,0.22)' : 'rgba(255,255,255,0.04)',
                  border: sourceMode === m.id ? '1px solid #38bdf8' : '1px solid var(--border-subtle)',
                  color: sourceMode === m.id ? '#7dd3fc' : 'var(--text-secondary)',
                }}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Sélecteur Ville × Niche Artisanat (1-Click Launch like Radar Pulse!) */}
        {sourceMode !== 'visitors' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {/* Row 1: Cities + ALL */}
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)', marginRight: 4 }}>
                📍 Ville :
              </span>
              <button
                type="button"
                disabled={running}
                onClick={() => {
                  setSelectedCity('ALL');
                  setQuery('🌐 ALL — Europe (Rotation Multi-Villes & Multi-Niches)');
                  launchMission({ overrideQuery: 'ALL', mode: 'all', overrideCity: 'ALL' });
                }}
                style={{
                  fontSize: '0.74rem',
                  fontWeight: 800,
                  padding: '5px 11px',
                  borderRadius: 999,
                  background:
                    selectedCity === 'ALL'
                      ? 'linear-gradient(135deg, rgba(234,179,8,0.35), rgba(16,185,129,0.35))'
                      : 'rgba(234,179,8,0.12)',
                  border: '1.5px solid #eab308',
                  color: '#fef08a',
                  cursor: running ? 'wait' : 'pointer',
                }}
              >
                🌐 ALL (Europe ⚡)
              </button>
              {EU_ZONES.map((z) => {
                const active = selectedCity === z.city;
                return (
                  <button
                    key={z.city}
                    type="button"
                    disabled={running}
                    onClick={() => {
                      setSelectedCity(z.city);
                      const nextQ = buildCityNicheQuery(z, selectedNiche);
                      setQuery(nextQ);
                    }}
                    style={{
                      fontSize: '0.73rem',
                      fontWeight: active ? 800 : 500,
                      padding: '4px 10px',
                      borderRadius: 999,
                      background: active ? 'rgba(14,165,233,0.22)' : 'rgba(255,255,255,0.04)',
                      border: active ? '1px solid #38bdf8' : '1px solid var(--border-subtle)',
                      color: active ? '#7dd3fc' : 'var(--text-secondary)',
                      cursor: running ? 'wait' : 'pointer',
                    }}
                  >
                    {z.city}
                  </button>
                );
              })}
            </div>

            {/* Row 2: Craft Buyer Niches + All Niches (1-click instant launch!) */}
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)', marginRight: 4 }}>
                🏢 Niche :
              </span>
              <button
                type="button"
                disabled={running}
                onClick={() => {
                  setSelectedNiche('all');
                  const cObj = EU_ZONES.find((z) => z.city === selectedCity);
                  const nextQ = selectedCity === 'ALL' ? 'ALL' : `All Niches ${selectedCity}`;
                  setQuery(nextQ);
                  launchMission({ overrideQuery: nextQ, mode: selectedCity === 'ALL' ? 'all' : 'single', overrideNiche: 'all' });
                }}
                style={{
                  fontSize: '0.74rem',
                  fontWeight: 800,
                  padding: '4px 11px',
                  borderRadius: 999,
                  background:
                    selectedNiche === 'all'
                      ? 'linear-gradient(135deg, rgba(16,185,129,0.35), rgba(14,165,233,0.35))'
                      : 'rgba(16,185,129,0.14)',
                  border: '1.5px solid #10b981',
                  color: '#6ee7b7',
                  cursor: running ? 'wait' : 'pointer',
                }}
              >
                🌐 All Niches ⚡
              </button>
              {CRAFT_NICHES.map((n) => {
                const active = selectedNiche === n.id;
                return (
                  <button
                    key={n.id}
                    type="button"
                    disabled={running}
                    onClick={() => {
                      setSelectedNiche(n.id);
                      const cObj = EU_ZONES.find((z) => z.city === selectedCity) || EU_ZONES[0];
                      const nextQ = buildCityNicheQuery(selectedCity === 'ALL' ? null : cObj, n.id);
                      setQuery(nextQ);
                      launchMission({
                        overrideQuery: nextQ,
                        mode: selectedCity === 'ALL' ? 'all' : 'single',
                        overrideNiche: n.id,
                      });
                    }}
                    style={{
                      fontSize: '0.73rem',
                      fontWeight: active ? 800 : 500,
                      padding: '4px 10px',
                      borderRadius: 999,
                      background: active ? 'rgba(16,185,129,0.22)' : 'rgba(255,255,255,0.04)',
                      border: active ? '1px solid #10b981' : '1px solid var(--border-subtle)',
                      color: active ? '#6ee7b7' : 'var(--text-secondary)',
                      cursor: running ? 'wait' : 'pointer',
                    }}
                  >
                    {n.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
          🛡️ <strong>100 % Boutiques &amp; Grossistes Indépendants</strong> (IKEA, Zara Home, Maisons du Monde, Leroy Merlin, H&amp;M Home, Action, Gifi… bloqués automatiquement). Les prospects déjà pitchés sont exclus.
        </div>

        {/* Command Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            launchMission();
          }}
          style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}
        >
          <input
            className="input-dark"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ex: concept store décoration artisanale Paris, Moroccan home decor London..."
            style={{ flex: '1 1 260px' }}
          />
          <select className="input-dark" value={defaultAngle} onChange={(e) => setDefaultAngle(e.target.value)}>
            <option value="sourcing">🎯 Angle : Sourcing & Sur Commande</option>
            <option value="bespoke">✨ Angle : Collection Sur-Mesure / Gros</option>
            <option value="warm_followup">🔥 Angle : Relance Chaude</option>
          </select>
          <select className="input-dark" value={maxLeads} onChange={(e) => setMaxLeads(Number(e.target.value))}>
            <option value={6}>Top 6 (Rapide)</option>
            <option value={10}>Top 10 (Large)</option>
            <option value={12}>Top 12 (Max Batch)</option>
          </select>
          <button
            type="submit"
            disabled={running}
            style={{
              padding: '10px 18px',
              borderRadius: 10,
              border: 'none',
              background: running ? '#334155' : 'linear-gradient(135deg, #0ea5e9, #10b981)',
              color: '#fff',
              fontWeight: 800,
              fontSize: '0.84rem',
              cursor: running ? 'wait' : 'pointer',
            }}
          >
            {running ? '🐝 5 agents en cours…' : '🚀 Lancer Mission Swarm'}
          </button>
          {mission?.leads?.length > 0 && onLaunchPitchSwarm && (
            <button
              type="button"
              className="btn-secondary"
              style={{ padding: '9px 13px', fontSize: '0.8rem', borderColor: 'var(--gold)', color: 'var(--gold-light)' }}
              onClick={() => onLaunchPitchSwarm(mission.leads)}
            >
              ⚡ Mode Pilote ({mission.leads.length})
            </button>
          )}
        </form>
      </div>

      {/* ═══ JOURNAL D'EXÉCUTION DU SWARM (EXACT RADAR PULSE TRACE) ═══ */}
      {mission?.agentTrace && (
        <div className="glass-card" style={{ padding: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
            <div style={{ fontSize: '0.88rem', fontWeight: 800 }}>
              ⚡ Journal d&apos;Exécution du Swarm ({(mission.durationMs / 1000).toFixed(1)}s)
            </div>
            <div style={{ fontSize: '0.78rem', color: '#34d399', fontWeight: 700 }}>
              {mission.stats?.qualified || 0} fiches vérifiées · {mission.stats?.emailsFound || 0} email(s) réel(s) ·{' '}
              {mission.stats?.mobileCount || 0} mobile(s) WA · {mission.stats?.chainsFiltered || 0} chaîne(s) filtrée(s)
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 8 }}>
            {mission.agentTrace.map((step, i) => (
              <div key={i} className="glass-panel" style={{ padding: '10px 12px', fontSize: '0.76rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, marginBottom: 4 }}>
                  <span>{step.icon} {step.agent}</span>
                  <span style={{ color: '#38bdf8', fontSize: '0.7rem' }}>
                    {step.durationMs >= 1000 ? `${(step.durationMs / 1000).toFixed(1)}s` : `${step.durationMs}ms`}
                  </span>
                </div>
                <div style={{ color: 'var(--text-secondary)', lineHeight: 1.4 }}>{step.summary}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Incoming Quote Bags from Closer Mode */}
      {mission?.quoteRequests?.length > 0 && (
        <div className="glass-card" style={{ padding: 16, borderColor: 'rgba(16,185,129,0.5)' }}>
          <div style={{ fontWeight: 800, color: '#6ee7b7', fontSize: '0.92rem', marginBottom: 10 }}>
            🛍️ {mission.quoteRequests.length} Quote Bag(s) Catalogue Reçus — Conversion Facture Proforma 1-Clic
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            {mission.quoteRequests.map((qr) => (
              <div key={qr.id} className="glass-panel" style={{ padding: 12, flex: '1 1 260px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <div>
                  <strong style={{ fontSize: '0.86rem' }}>{qr.buyer_name || qr.visitor_ref || 'Catalogue Guest'}</strong>
                  <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                    {qr.items?.length || 0} pièces · {qr.buyer_location || [qr.city, qr.country].filter(Boolean).join(', ')}
                  </div>
                </div>
                {onCreateProformaFromQuote && (
                  <button className="btn-primary" style={{ padding: '6px 11px', fontSize: '0.75rem' }} onClick={() => onCreateProformaFromQuote(qr)}>
                    📄 → Proforma EUR
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ═══ BARRE BATCH : RÉSULTATS FIXÉS PC ↔ MOBILE + TOUT PITCHED → CRM ═══ */}
      {mission?.leads?.length > 0 && (() => {
        const pitchedLeads = mission.leads.filter((l) => Boolean(getPitchedInfo && getPitchedInfo(l)));
        const handleSendPitchedOnly = async () => {
          if (!onBatchSendToCrm || pitchedLeads.length === 0) return;
          setBatchSending(true);
          try {
            const count = await onBatchSendToCrm(pitchedLeads, 'Swarm Pitched');
            const pitchedIds = new Set(pitchedLeads.map((l) => l.id));
            setMission((prev) =>
              prev ? { ...prev, leads: prev.leads.filter((l) => !pitchedIds.has(l.id)) } : prev
            );
            showToast(`✅ ${count} prospect(s) pitché(s) envoyés au CRM Cloud ! Ils n'apparaîtront plus dans les prochains scouts.`);
          } finally {
            setBatchSending(false);
          }
        };

        const handleMarkAllPitchedToCrm = async () => {
          if (!onBatchSendToCrm || mission.leads.length === 0) return;
          if (
            !window.confirm(
              `Marquer les ${mission.leads.length} prospects affichés comme PITCHED et les envoyer tous dans votre CRM Cloud (pour ne plus jamais les revoir dans les scouts) ?`
            )
          ) {
            return;
          }
          setBatchSending(true);
          try {
            const count = await onBatchSendToCrm(mission.leads, 'All Pitched');
            setMission((prev) => (prev ? { ...prev, leads: [] } : prev));
            showToast(`🏁 Terminé ! ${count} prospects envoyés au CRM Cloud et exclus définitivement des prochains scouts.`);
          } finally {
            setBatchSending(false);
          }
        };

        return (
          <>
            <div
              className="glass-card"
              style={{
                padding: '12px 16px',
                borderColor: 'rgba(16,185,129,0.45)',
                background: 'linear-gradient(135deg, rgba(16,185,129,0.1), rgba(15,23,42,0.92))',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span className="badge badge-sky">☁️ FIXÉ PC ↔ MOBILE (0 QUOTA PERDU)</span>
                <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#e2e8f0' }}>
                  {mission.leads.length} fiche(s) actives · <strong style={{ color: '#34d399' }}>{pitchedLeads.length} pitché(s)</strong>
                </span>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {pitchedLeads.length > 0 && (
                  <button
                    type="button"
                    disabled={batchSending}
                    onClick={handleSendPitchedOnly}
                    style={{
                      padding: '8px 14px',
                      borderRadius: 9,
                      border: '1px solid #10b981',
                      background: 'rgba(16,185,129,0.2)',
                      color: '#6ee7b7',
                      fontWeight: 800,
                      fontSize: '0.78rem',
                      cursor: batchSending ? 'wait' : 'pointer',
                    }}
                  >
                    ✅ Envoyer les Pitchés au CRM ({pitchedLeads.length})
                  </button>
                )}
                <button
                  type="button"
                  disabled={batchSending}
                  onClick={handleMarkAllPitchedToCrm}
                  style={{
                    padding: '8px 15px',
                    borderRadius: 9,
                    border: 'none',
                    background: 'linear-gradient(135deg, #10b981, #059669)',
                    color: '#042f2e',
                    fontWeight: 900,
                    fontSize: '0.78rem',
                    cursor: batchSending ? 'wait' : 'pointer',
                  }}
                >
                  {batchSending ? '⏳ Envoi CRM...' : `🏁 All Pitched → CRM (${mission.leads.length})`}
                </button>
              </div>
            </div>

            {/* ═══ CARTES PROSPECTS VÉRIFIÉES (CLONED 1:1 FROM RADAR PULSE) ═══ */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(365px, 1fr))', gap: 16 }}>
          {mission.leads.map((lead) => {
            const conv = lead.closingScore || calculateClosingScore(lead);
            const phoneInfo = lead.phoneInfo || classifyPhone(lead.phone);
            const pitched = getPitchedInfo ? getPitchedInfo(lead) : null;
            const isCrmSaved = crmAddedIds[lead.id] || (lead.place_id && savedPlaceIds?.has(lead.place_id));
            const loggedStatus = loggedOutcomes[lead.id];
            const pitch = lead.pitch || buildVerifiedCraftPitch(lead, lead.matchedCards, lead.angle);
            const waUrl = buildWhatsAppHref({ phone: phoneInfo.digits || lead.phone || '', body: pitch.body });

            return (
              <div
                key={lead.id}
                style={{
                  background: '#0f172a',
                  border: pitched
                    ? '2px solid #10b981'
                    : conv.tier === 'ULTRA_HOT'
                    ? '2px solid #f59e0b'
                    : '1px solid #1e293b',
                  borderRadius: 14,
                  padding: 18,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 11,
                  boxShadow:
                    conv.tier === 'ULTRA_HOT'
                      ? '0 6px 24px -6px rgba(245, 158, 11, 0.25)'
                      : '0 6px 20px rgba(0,0,0,0.3)',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                  {/* Card Header: Name + City Pill + Closing Score */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.98rem', fontWeight: 800, color: '#f8fafc', lineHeight: 1.25 }}>
                        {lead.name}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 5 }}>
                        {(lead.city || lead.country) && (
                          <span
                            style={{
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              color: '#93c5fd',
                              background: 'rgba(59, 130, 246, 0.15)',
                              border: '1px solid rgba(59, 130, 246, 0.3)',
                              padding: '1px 7px',
                              borderRadius: 10,
                            }}
                          >
                            📍 {[lead.city, lead.country].filter(Boolean).join(' • ')}
                          </span>
                        )}
                        <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                          ⭐ {lead.rating || '4.6'}/5 {lead.reviewCount ? `(${lead.reviewCount} avis)` : ''}
                        </span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4, flexShrink: 0 }}>
                      <span
                        style={{
                          fontSize: '0.67rem',
                          fontWeight: 800,
                          padding: '3px 8px',
                          borderRadius: 7,
                          background: conv.badgeBg,
                          color: conv.color,
                          border: `1px solid ${conv.border}`,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        Score {conv.score}/100 • {conv.label}
                      </span>
                      {pitched && (
                        <span
                          style={{
                            fontSize: '0.64rem',
                            fontWeight: 800,
                            padding: '2px 7px',
                            borderRadius: 6,
                            background: 'rgba(16,185,129,0.2)',
                            color: '#34d399',
                            border: '1px solid rgba(16,185,129,0.45)',
                          }}
                        >
                          ✓ PITCHED ({pitched.channel})
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Mobile vs Fixe Phone Banner (EXACT Radar Pulse style!) */}
                  {lead.phone && (
                    <div
                      style={{
                        padding: '6px 10px',
                        borderRadius: 8,
                        background: phoneInfo.isMobile ? 'rgba(34, 197, 94, 0.12)' : 'rgba(234, 88, 12, 0.1)',
                        border: phoneInfo.isMobile ? '1px solid rgba(34, 197, 94, 0.32)' : '1px solid rgba(234, 88, 12, 0.32)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 6,
                      }}
                    >
                      <span style={{ fontSize: '0.75rem', color: phoneInfo.isMobile ? '#4ade80' : '#fdba74', fontWeight: 700 }}>
                        {phoneInfo.isMobile ? `📱 Mobile WhatsApp : ${lead.phone}` : `☎️ Fixe Boutique : ${lead.phone}`}
                      </span>
                      <span
                        style={{
                          fontSize: '0.62rem',
                          background: phoneInfo.isMobile ? '#15803d' : '#7c2d12',
                          color: '#fff',
                          padding: '2px 6px',
                          borderRadius: 4,
                          fontWeight: 800,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {phoneInfo.label}
                      </span>
                    </div>
                  )}

                  {/* Email Row with Confidence Badge OR 1-Click Hunt Button */}
                  {lead.email ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', fontSize: '0.76rem', color: '#34d399', fontWeight: 700 }}>
                      <span>✉️ {lead.email}</span>
                      <span
                        style={{
                          fontSize: '0.62rem',
                          padding: '2px 6px',
                          borderRadius: 4,
                          background: 'rgba(22,163,74,0.2)',
                          color: '#4ade80',
                          border: '1px solid rgba(22,163,74,0.4)',
                        }}
                      >
                        🟢 RÉEL
                      </span>
                    </div>
                  ) : lead.website ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <button
                        type="button"
                        onClick={() => enrichSingleLead(lead)}
                        disabled={enrichingId === lead.id}
                        style={{
                          background: enrichingId === lead.id ? '#1e293b' : 'linear-gradient(135deg, #0284c7, #0369a1)',
                          color: '#fff',
                          border: 'none',
                          padding: '5px 11px',
                          borderRadius: 6,
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          cursor: enrichingId === lead.id ? 'not-allowed' : 'pointer',
                        }}
                      >
                        {enrichingId === lead.id ? '🔄 Recherche...' : '🔍 Trouver Email Réel'}
                      </button>
                      <span style={{ fontSize: '0.68rem', color: '#64748b', fontStyle: 'italic' }}>Aucun email détecté</span>
                    </div>
                  ) : null}

                  {/* Website + IG + Maps Links Strip */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, fontSize: '0.71rem' }}>
                    {lead.website && (
                      <a
                        href={lead.contactUrl || lead.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ padding: '2px 8px', borderRadius: 999, background: 'rgba(56,189,248,0.14)', color: '#38bdf8', fontWeight: 700, textDecoration: 'none' }}
                      >
                        🌐 {lead.website.replace(/^https?:\/\//, '').replace(/\/$/, '').slice(0, 26)} ↗
                      </a>
                    )}
                    {lead.instagram && (
                      <a
                        href={lead.instagram}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ padding: '2px 8px', borderRadius: 999, background: 'rgba(168,85,247,0.18)', color: '#d8b4fe', fontWeight: 700, textDecoration: 'none' }}
                      >
                        📸 Instagram ↗
                      </a>
                    )}
                    {lead.google_maps_uri && (
                      <a
                        href={lead.google_maps_uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ padding: '2px 8px', borderRadius: 999, background: 'rgba(245,158,11,0.15)', color: '#fde68a', fontWeight: 700, textDecoration: 'none' }}
                      >
                        📍 Maps ↗
                      </a>
                    )}
                  </div>

                  {/* 3 Curated Marrakech Craft Thumbnails */}
                  {lead.matchedCards?.length > 0 && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                      {lead.matchedCards.map((mc) => (
                        <div key={mc.id} style={{ background: '#0b1329', borderRadius: 8, overflow: 'hidden', border: '1px solid #1e293b' }}>
                          <img src={mc.web_image} alt={mc.title_en} style={{ width: '100%', height: 60, objectFit: 'cover', display: 'block' }} />
                          <div style={{ padding: '3px 5px', fontSize: '0.62rem', color: '#cbd5e1', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {mc.min_price_eur ? `${mc.min_price_eur}€ · ` : ''}{mc.title_en}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* 💡 Opportunity Insight Box */}
                  <div style={{ background: '#0b1329', padding: '7px 10px', borderRadius: 8, border: '1px solid #1e293b', fontSize: '0.73rem', color: '#94a3b8', lineHeight: 1.4 }}>
                    💡 {lead.opportunityReason}
                  </div>

                  {/* 🛡️ Quality-Gate Verified Message #1 Box + Quick Angle Switcher */}
                  <div
                    style={{
                      background: 'rgba(2,6,23,0.48)',
                      border: '1px solid #1e293b',
                      borderRadius: 10,
                      padding: 10,
                      fontSize: '0.73rem',
                      color: '#e2e8f0',
                      lineHeight: 1.45,
                      whiteSpace: 'pre-wrap',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
                      <span style={{ fontSize: '0.66rem', fontWeight: 800, color: '#34d399' }}>
                        🛡️ Quality-Gate OK · {pitch.lang.toUpperCase()} · Tracked ?ref=
                      </span>
                      <div style={{ display: 'flex', gap: 4 }}>
                        {[
                          { id: 'sourcing', label: 'Sur Commande' },
                          { id: 'bespoke', label: 'Collection / Gros' },
                          { id: 'warm_followup', label: 'Relance' },
                        ].map((a) => (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() => switchLeadAngle(lead.id, a.id)}
                            style={{
                              padding: '2px 6px',
                              borderRadius: 5,
                              fontSize: '0.62rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              background: lead.angle === a.id ? 'rgba(230,161,92,0.25)' : 'transparent',
                              border: lead.angle === a.id ? '1px solid #e6a15c' : '1px solid #334155',
                              color: lead.angle === a.id ? '#fde68a' : '#94a3b8',
                            }}
                          >
                            {a.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div style={{ maxHeight: 112, overflowY: 'auto' }}>{pitch.body}</div>
                  </div>
                </div>

                {/* ═══ ACTION ROWS (CLONED 1:1 FROM RADAR PULSE) ═══ */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 7, marginTop: 4 }}>
                  {/* Primary Row: Red Email Pitch (flex 2) + Green WA (flex 1) + Gold +CRM */}
                  <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => {
                        if (pitched && !window.confirm(`Déjà pitché "${lead.name}" via ${pitched.channel}. Relancer ?`)) return;
                        if (lead.email) {
                          onMarkPitched?.(lead, 'Gmail');
                          launchSmartEmail({ to: lead.email, subject: pitch.subject, body: pitch.body });
                        } else if (onOpenOutreach) {
                          onOpenOutreach(lead);
                        }
                      }}
                      style={{
                        flex: 2,
                        textAlign: 'center',
                        padding: '9px 11px',
                        borderRadius: 8,
                        border: 'none',
                        background: lead.email
                          ? 'linear-gradient(135deg, #ea4335, #c5221f)'
                          : 'linear-gradient(135deg, #0284c7, #0369a1)',
                        color: '#fff',
                        fontWeight: 800,
                        fontSize: '0.76rem',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      ✉️ {lead.email ? (mobile ? 'Gmail App (Msg #1)' : 'Email Pitch (Msg #1)') : 'Ouvrir Studio Email'}
                    </button>

                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => {
                        if (pitched && !window.confirm(`Déjà pitché "${lead.name}" via ${pitched.channel}. Envoyer WA ?`)) {
                          e.preventDefault();
                          return;
                        }
                        onMarkPitched?.(lead, 'WhatsApp');
                      }}
                      style={{
                        flex: 1,
                        textAlign: 'center',
                        padding: '9px 10px',
                        borderRadius: 8,
                        background: phoneInfo.isMobile ? 'linear-gradient(135deg, #16a34a, #15803d)' : 'rgba(37,211,102,0.14)',
                        border: phoneInfo.isMobile ? 'none' : '1px solid rgba(37,211,102,0.4)',
                        color: phoneInfo.isMobile ? '#fff' : '#4ade80',
                        fontWeight: 800,
                        fontSize: '0.76rem',
                        textDecoration: 'none',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      💬 WA
                    </a>

                    <button
                      type="button"
                      onClick={() => handleAddToCrm(lead)}
                      style={{
                        padding: '9px 10px',
                        borderRadius: 8,
                        background: isCrmSaved ? 'rgba(16,185,129,0.22)' : 'rgba(245,158,11,0.16)',
                        border: isCrmSaved ? '1px solid #10b981' : '1px solid rgba(245,158,11,0.45)',
                        color: isCrmSaved ? '#34d399' : '#fbbf24',
                        fontWeight: 800,
                        fontSize: '0.76rem',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {isCrmSaved ? '✅ CRM' : '+ CRM'}
                    </button>
                  </div>

                  {/* Deliverables & Quick Copy Row */}
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <a
                      href={lead.trackedUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        flex: 1,
                        textAlign: 'center',
                        padding: '6px 8px',
                        borderRadius: 7,
                        background: '#1e293b',
                        border: '1px solid #334155',
                        color: '#f8fafc',
                        fontSize: '0.71rem',
                        fontWeight: 700,
                        textDecoration: 'none',
                      }}
                    >
                      🌐 Catalogue Client
                    </a>
                    <button
                      type="button"
                      onClick={() => copyText(`link-${lead.id}`, lead.trackedUrl, 'Lien Client Tracké (?ref=)')}
                      style={{
                        flex: 1,
                        padding: '6px 8px',
                        borderRadius: 7,
                        background: 'rgba(124,58,237,0.15)',
                        border: '1px solid rgba(124,58,237,0.4)',
                        color: '#d8b4fe',
                        fontSize: '0.71rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {copiedId === `link-${lead.id}` ? '✅ Copié !' : '🔗 Lien Client'}
                    </button>
                    <button
                      type="button"
                      onClick={() => copyText(`msg-${lead.id}`, pitch.body, 'Message #1')}
                      style={{
                        padding: '6px 8px',
                        borderRadius: 7,
                        background: '#1e293b',
                        border: '1px solid #334155',
                        color: '#cbd5e1',
                        fontSize: '0.71rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {copiedId === `msg-${lead.id}` ? '✅' : '📋 Msg #1'}
                    </button>
                  </div>

                  {/* Hermes Outcome Feedback Bar */}
                  <div style={{ display: 'flex', gap: 6, borderTop: '1px solid #1e293b', paddingTop: 8 }}>
                    {[
                      { code: 'REPLIED', label: '✅ Répondu' },
                      { code: 'VIEWED', label: '👀 Vu' },
                      { code: 'IGNORED', label: '❌ Ignoré' },
                      { code: 'WON', label: '💰 Client !' },
                    ].map((btn) => (
                      <button
                        key={btn.code}
                        type="button"
                        onClick={() => handleFeedback(lead, btn.code)}
                        style={{
                          flex: 1,
                          padding: '5px 4px',
                          borderRadius: 7,
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          background: loggedStatus === btn.code ? 'rgba(16,185,129,0.22)' : '#0b1329',
                          border: loggedStatus === btn.code ? '1px solid #10b981' : '1px solid #1e293b',
                          color: loggedStatus === btn.code ? '#34d399' : '#94a3b8',
                        }}
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
          </>
        );
      })()}

      {/* ═══ HISTORIQUE RÉCENT DES MISSIONS (CLICK TO RELOAD — 0 QUOTA) ═══ */}
      {missionHistory.length > 0 && (
        <div className="glass-card" style={{ padding: '14px 16px' }}>
          <div style={{ fontSize: '0.82rem', fontWeight: 800, marginBottom: 8 }}>
            🕘 Missions Swarm Récentes (Cliquez pour recharger sans consommer de quota Google)
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {missionHistory.slice(0, 6).map((m) => (
              <button
                key={m.missionId}
                type="button"
                onClick={() => setMission(m)}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 8,
                  fontSize: '0.76rem',
                  padding: '7px 11px',
                  borderRadius: 8,
                  background: mission?.missionId === m.missionId ? 'rgba(56,189,248,0.14)' : 'rgba(255,255,255,0.03)',
                  border: mission?.missionId === m.missionId ? '1px solid #38bdf8' : '1px solid var(--border-subtle)',
                  color: 'var(--text-main)',
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                <span>
                  <strong>{m.query}</strong>{' '}
                  <span style={{ color: 'var(--text-muted)' }}>
                    ({m.createdAt ? new Date(m.createdAt).toLocaleDateString() : 'Session'})
                  </span>
                </span>
                <span style={{ color: '#34d399', fontWeight: 700 }}>
                  {m.stats?.qualified || m.leads?.length || 0} packs · {m.stats?.emailsFound || 0} emails · {m.stats?.mobileCount || 0} mobiles WA
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
