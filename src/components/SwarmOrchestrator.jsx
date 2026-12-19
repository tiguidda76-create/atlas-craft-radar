import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Cpu, Radar, Search, Package, PenTool, Flame, Play, Square, CheckCircle2,
  AlertTriangle, Mail, MessageSquare, Instagram, Globe, Sparkles, Send,
  FileText, PlusCircle, Check, RefreshCw, Zap, Users, ArrowRight, ShieldCheck
} from 'lucide-react';
import { launchSmartEmail, buildWhatsAppHref, isMobileDevice } from '../utils/outreachHelpers.js';

const SWARM_SESSION_KEY = 'atlas_swarm_mission_results_v1';

const EU_CITIES = [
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

const NICHES = [
  { id: 'concept', label: 'Boho & Artisan Concept Stores', q: { fr: 'concept store décoration artisanale', en: 'artisan homeware concept store', de: 'Boho Interior Concept Store', es: 'concept store decoración artesanal' } },
  { id: 'moroccan', label: 'Moroccan & Oriental Decor', q: { fr: 'décoration marocaine artisanat', en: 'Moroccan home decor boutique', de: 'Marokkanische Deko Boutique', es: 'decoración marroquí artesanía' } },
  { id: 'rugs', label: 'Rugs, Kilims & Textiles', q: { fr: 'boutique tapis berbères kilim', en: 'handmade rugs kilim boutique', de: 'Berberteppiche Boutique', es: 'tienda alfombras artesanales' } },
  { id: 'ceramics', label: 'Ceramics & Tableware', q: { fr: 'boutique céramique artisanale vaisselle', en: 'handmade ceramics pottery shop', de: 'handgemachte Keramik Boutique', es: 'tienda cerámica artesanal' } },
  { id: 'wholesale', label: 'Home Decor Wholesalers', q: { fr: 'grossiste décoration maison', en: 'home decor wholesaler showroom', de: 'Großhandel Wohnaccessoires', es: 'mayorista decoración hogar' } },
];

const MISSIONS = [
  {
    id: 'city_blitz',
    title: 'EU City Live Blitz',
    badge: 'FULL 5-AGENT PIPELINE',
    desc: 'Scout discovers fresh boutiques in any EU city → Hunter Swarm scrapes emails/IG in parallel → Curator matches 3 crafts → Pitch Writer drafts localized pitches.',
    color: '#38bdf8',
  },
  {
    id: 'crm_swarm',
    title: 'CRM Enrichment & Pitch Prep',
    badge: 'ZERO GOOGLE QUOTA',
    desc: 'Takes untouched EU prospects from your CRM, hunts missing emails/Instagrams in parallel, matches exact craft cards, updates CRM, and prepares 1-click pitches.',
    color: '#e6a15c',
  },
  {
    id: 'discovery_box',
    title: '€240 Discovery Box Campaign',
    badge: 'HIGHEST REPLY RATE',
    desc: 'Targets European physical boutiques & concept stores with a low-friction 5-piece Curated Trial Box (€240 EUR delivered via DHL/FedEx).',
    color: '#c084fc',
  },
  {
    id: 'closer_swarm',
    title: 'Hot Visitors & Follow-Up Closer',
    badge: 'WARM LEADS FIRST',
    desc: 'Scans live Catalogue Visitors, Incoming Quote Bags, and Day +4/+10 Follow-Ups to draft warm follow-up pitches & 1-click Proforma Invoices.',
    color: '#10b981',
  },
];

const INITIAL_AGENTS = [
  { id: 'scout', name: 'Scout Agent', role: 'EU Discovery & Target Filter', icon: Radar, status: 'idle', metric: 'Ready' },
  { id: 'hunter', name: 'Hunter Swarm', role: 'Parallel Email / IG / WA Scraper', icon: Search, status: 'idle', metric: '4× parallel' },
  { id: 'curator', name: 'Craft Curator', role: '150-Piece Catalogue Matcher', icon: Package, status: 'idle', metric: 'Ready' },
  { id: 'writer', name: 'Pitch Writer', role: 'EN / FR / DE / ES Copywriter', icon: PenTool, status: 'idle', metric: 'Clean sig' },
  { id: 'closer', name: 'Closer Agent', role: 'Visitors, Quotes & Follow-Ups', icon: Flame, status: 'idle', metric: 'Live' },
];

function matchCraftsForLead(categories = [], focusNotes = '', catalogue = []) {
  const wantedCats = new Set((categories || []).map((c) => String(c).toLowerCase()));
  const notesLow = String(focusNotes || '').toLowerCase();

  const scored = catalogue.map((item) => {
    let score = 0;
    const catLow = String(item.category || '').toLowerCase();
    if (wantedCats.has(catLow)) score += 45;
    if (item.min_price_eur != null) score += 25; // Prefer priced items for higher B2B conversion!
    const titleLow = `${item.title_en || ''} ${item.title_fr || ''}`.toLowerCase();
    if (notesLow && (notesLow.includes('lamp') || notesLow.includes('light')) && catLow.includes('light')) score += 20;
    if (notesLow && (notesLow.includes('rug') || notesLow.includes('tapis')) && catLow.includes('rug')) score += 20;
    if (notesLow && (notesLow.includes('ceramic') || notesLow.includes('potter')) && catLow.includes('ceramic')) score += 20;
    if (notesLow && (notesLow.includes('basket') || notesLow.includes('vanner')) && catLow.includes('basket')) score += 20;
    if (notesLow && (notesLow.includes('wood') || notesLow.includes('tray')) && catLow.includes('wood')) score += 20;
    if (titleLow.includes('zellige') || titleLow.includes('doum') || titleLow.includes('tamegroute')) score += 8;
    return { item, score };
  });

  scored.sort((a, b) => b.score - a.score);
  // Diversify categories slightly across the 3 picked cards
  const picked = [];
  const usedIds = new Set();
  for (const s of scored) {
    if (picked.length >= 3) break;
    if (!usedIds.has(s.item.id)) {
      usedIds.add(s.item.id);
      picked.push(s.item);
    }
  }
  return picked;
}

function resolveLang(lead) {
  const l = String(lead.language || '').toLowerCase();
  if (['fr', 'de', 'es', 'en'].includes(l)) return l;
  const c = String(lead.country || '').toLowerCase();
  if (c.includes('france') || c.includes('belg')) return 'fr';
  if (c.includes('germany') || c.includes('switz') || c.includes('austria')) return 'de';
  if (c.includes('spain')) return 'es';
  return 'en';
}

function buildSwarmPitch(lead, matchedCards, angle = 'no_moq') {
  const lang = resolveLang(lead);
  const country = lead.country || 'Europe';
  const catUrl = `https://marrakech-collective-catalogue.vercel.app/?ref=${encodeURIComponent(lead.name || 'Boutique')}`;
  const cardList = (matchedCards || [])
    .slice(0, 3)
    .map((c) => `• ${lang === 'fr' ? c.title_fr || c.title_en : c.title_en}${c.min_price_eur ? ` (${c.price_display})` : ''}`)
    .join('\n');

  const sig =
    'Hassan Tiguidda — The Marrakech Collective (Marrakech, Morocco)\n' +
    'WhatsApp / Tel: +212 632 155 430 | Email: tiguidda76@gmail.com';

  if (angle === 'discovery_box') {
    if (lang === 'fr') {
      return {
        lang,
        subject: 'Artisan à Marrakech – The Marrakech Collective',
        body:
          `Bonjour l'équipe de ${lead.name},\n\n` +
          `Nous suivons votre belle sélection déco et pensons que nos pièces artisanales de Marrakech s'intégreraient parfaitement chez vous :\n${cardList}\n\n` +
          `Pour tester sans risque la qualité de notre atelier, nous proposons un Coffret Découverte Boutique (5 best-sellers artisanaux) à 240 € tout compris, livraison express DHL/FedEx vers ${country} incluse — et aucun minimum de commande (No MOQ) par la suite.\n\n` +
          `Catalogue : ${catUrl}\n\n` +
          `Bien cordialement,\n${sig}`,
      };
    }
    if (lang === 'de') {
      return {
        lang,
        subject: 'Direct from Marrakech – The Marrakech Collective',
        body:
          `Hallo liebes ${lead.name}-Team,\n\n` +
          `Ihre kuratierte Auswahl gefällt uns sehr — folgende handgefertigte Stücke aus unserer Werkstatt in Marrakesch würden wunderbar passen:\n${cardList}\n\n` +
          `Für einen risikofreien Test bieten wir eine Boutique-Discovery-Box (5 handverlesene Bestseller) für 240 € komplett inkl. DHL/FedEx-Lieferung nach ${country} an — danach jederzeit ohne Mindestbestellmenge (No MOQ).\n\n` +
          `Katalog: ${catUrl}\n\n` +
          `Herzliche Grüße,\n${sig}`,
      };
    }
    if (lang === 'es') {
      return {
        lang,
        subject: 'Direct from Marrakech – The Marrakech Collective',
        body:
          `Hola equipo de ${lead.name},\n\n` +
          `Admiramos vuestra selección de decoración y creemos que estas piezas artesanales de nuestro taller en Marrakech encajarían genial:\n${cardList}\n\n` +
          `Para probar nuestra calidad sin riesgo, ofrecemos una Caja Descubrimiento Boutique (5 piezas superventas) por 240 € todo incluido con envío DHL/FedEx a ${country} — y sin pedido mínimo (No MOQ).\n\n` +
          `Catálogo: ${catUrl}\n\n` +
          `Un saludo cordial,\n${sig}`,
      };
    }
    return {
      lang,
      subject: 'Direct from Marrakech – The Marrakech Collective',
      body:
        `Hello ${lead.name} Team,\n\n` +
        `We love your curated aesthetic and picked a few handmade Marrakech pieces that fit your store:\n${cardList}\n\n` +
        `To make trying our workshop effortless, we offer a Curated 5-Piece Boutique Discovery Box for €240 all-in (DHL/FedEx delivery to ${country} included) — and No Minimum Order Quantity (No MOQ) on all future orders.\n\n` +
        `Catalogue: ${catUrl}\n\n` +
        `Warm regards,\n${sig}`,
    };
  }

  if (angle === 'warm_followup') {
    if (lang === 'fr') {
      return {
        lang,
        subject: 'Artisan à Marrakech – The Marrakech Collective',
        body:
          `Bonjour l'équipe de ${lead.name},\n\n` +
          `Petit suivi rapide suite à votre intérêt pour nos créations artisanales de Marrakech${lead._visitedDetail ? ` (${lead._visitedDetail})` : ''}.\n\n` +
          `Souhaitez-vous recevoir un devis rapide en EUR (livraison porte-à-porte vers ${country} incluse) ou tester notre Coffret Découverte 5 pièces à 240 € livré ? Aucun minimum de commande.\n\n` +
          `Catalogue : ${catUrl}\n\n` +
          `Bien cordialement,\n${sig}`,
      };
    }
    return {
      lang,
      subject: 'Direct from Marrakech – The Marrakech Collective',
      body:
        `Hello ${lead.name} Team,\n\n` +
        `Quick follow-up regarding our handmade Moroccan decor from Marrakech${lead._visitedDetail ? ` (${lead._visitedDetail})` : ''}.\n\n` +
        `Would you like a quick EUR quote with door-to-door shipping to ${country}, or our €240 5-Piece Boutique Discovery Box (delivery included)? No minimum order quantity.\n\n` +
        `Catalogue: ${catUrl}\n\n` +
        `Warm regards,\n${sig}`,
    };
  }

  // Default: No-MOQ Personalized Direct Artisan Pitch
  if (lang === 'fr') {
    return {
      lang,
      subject: 'Artisan à Marrakech – The Marrakech Collective',
      body:
        `Bonjour l'équipe de ${lead.name},\n\n` +
        `Nous apprécions beaucoup l'univers de votre boutique et avons sélectionné quelques créations de notre atelier à Marrakech qui vous correspondent :\n${cardList}\n\n` +
        `Nous travaillons en direct de Marrakech sans aucun minimum de commande (No MOQ), avec tarifs atelier en EUR (-12% dès 10 pièces, -20% dès 25 pièces) et livraison porte-à-porte vers ${country}.\n\n` +
        `Catalogue : ${catUrl}\n\n` +
        `Bien cordialement,\n${sig}`,
    };
  }
  if (lang === 'de') {
    return {
      lang,
      subject: 'Direct from Marrakech – The Marrakech Collective',
      body:
        `Hallo liebes ${lead.name}-Team,\n\n` +
        `Ihre Boutique-Auswahl begeistert uns — hier sind 3 handgefertigte Stücke aus unserer Werkstatt in Marrakesch, die perfekt passen:\n${cardList}\n\n` +
        `Wir liefern direkt aus Marrakesch ohne Mindestbestellmenge (No MOQ), mit direkten EUR-Werkstattpreisen und Tür-zu-Tür-Versand nach ${country}.\n\n` +
        `Katalog: ${catUrl}\n\n` +
        `Herzliche Grüße,\n${sig}`,
    };
  }
  if (lang === 'es') {
    return {
      lang,
      subject: 'Direct from Marrakech – The Marrakech Collective',
      body:
        `Hola equipo de ${lead.name},\n\n` +
        `Nos encanta el estilo de vuestra tienda y hemos seleccionado 3 piezas hechas a mano en Marrakech para vosotros:\n${cardList}\n\n` +
        `Trabajamos directo desde nuestro taller sin pedido mínimo (No MOQ), con precios en EUR y envío puerta a puerta a ${country}.\n\n` +
        `Catálogo: ${catUrl}\n\n` +
        `Un saludo cordial,\n${sig}`,
    };
  }
  return {
    lang,
    subject: 'Direct from Marrakech – The Marrakech Collective',
    body:
      `Hello ${lead.name} Team,\n\n` +
      `We admire your curated collection and selected 3 handmade pieces from our Marrakech workshop that match your style:\n${cardList}\n\n` +
      `We supply directly from Marrakech with No Minimum Order Quantity (No MOQ), workshop EUR pricing (-12% on 10+ pcs, -20% on 25+ pcs), and door-to-door shipping to ${country}.\n\n` +
      `Catalogue: ${catUrl}\n\n` +
      `Warm regards,\n${sig}`,
  };
}

export default function SwarmOrchestrator({
  apiBase,
  prospects,
  catalogue,
  pitchedMap,
  visitorData,
  googlePlacesConfigured,
  savedPlaceIds,
  getPitchedInfo,
  onMarkPitched,
  onAddProspect,
  onUpdateProspect,
  onOpenOutreach,
  onLaunchPitchSwarm,
  onCreateProformaFromQuote,
  onOpenSettings,
}) {
  const [selectedMission, setSelectedMission] = useState('crm_swarm');
  const [cityIdx, setCityIdx] = useState(0);
  const [nicheId, setNicheId] = useState('concept');
  const [crmCountry, setCrmCountry] = useState('All');
  const [batchSize, setBatchSize] = useState(8);
  const [autoSaveCrm, setAutoSaveCrm] = useState(true);
  const [skipPitched, setSkipPitched] = useState(true);

  const [running, setRunning] = useState(false);
  const [agents, setAgents] = useState(INITIAL_AGENTS);
  const [logs, setLogs] = useState([]);
  const [missionCards, setMissionCards] = useState(() => {
    try {
      const saved = sessionStorage.getItem(SWARM_SESSION_KEY);
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });
  const [quoteCards, setQuoteCards] = useState([]);
  const abortRef = useRef(false);
  const mobile = isMobileDevice();

  useEffect(() => {
    try {
      sessionStorage.setItem(SWARM_SESSION_KEY, JSON.stringify(missionCards));
    } catch {}
  }, [missionCards]);

  const countries = useMemo(() => {
    const s = new Set(prospects.map((p) => p.country).filter(Boolean));
    return ['All', ...Array.from(s).sort()];
  }, [prospects]);

  const pushLog = (agentName, text, tone = 'info') => {
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setLogs((prev) => [{ id: `${Date.now()}-${Math.random()}`, time, agentName, text, tone }, ...prev].slice(0, 60));
  };

  const setAgentState = (id, status, metric) => {
    setAgents((prev) => prev.map((a) => (a.id === id ? { ...a, status, metric: metric ?? a.metric } : a)));
  };

  const runParallelEnrich = async (targets) => {
    const concurrency = 4;
    const enriched = [...targets];
    let idx = 0;
    let emailsFound = 0;
    let igFound = 0;

    const worker = async () => {
      while (idx < targets.length && !abortRef.current) {
        const current = idx++;
        const lead = enriched[current];
        if (!lead.website || (lead.email && lead.instagram)) continue;
        try {
          const resp = await fetch(`${apiBase}/api/enrich/website`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ website: lead.website }),
          });
          if (resp.ok) {
            const data = await resp.json();
            const nextEmail = lead.email || data.email || '';
            const nextIg = lead.instagram || data.instagram || '';
            const nextPhone = lead.phone || data.whatsapp || '';
            if (data.email && !lead.email) emailsFound++;
            if (data.instagram && !lead.instagram) igFound++;
            enriched[current] = {
              ...lead,
              email: nextEmail,
              instagram: nextIg,
              phone: nextPhone,
              _contactUrl: data.contact_url || lead.website,
              _siteDescription: data.site_description || lead.focus_notes || '',
              categories: data.detected_crafts?.length ? data.detected_crafts : lead.categories,
            };
            if (lead.id && !String(lead.id).startsWith('place-') && !String(lead.id).startsWith('vis-') && onUpdateProspect) {
              if (data.email || data.instagram || data.whatsapp) {
                onUpdateProspect(lead.id, {
                  email: nextEmail,
                  instagram: nextIg,
                  phone: nextPhone,
                });
              }
            }
            pushLog(
              'Hunter Swarm',
              `${lead.name}: ${nextEmail ? `✓ ${nextEmail}` : 'No public email'}${nextIg ? ' · IG ✓' : ''}`,
              nextEmail ? 'success' : 'info'
            );
          }
        } catch {
          // ignore individual site timeouts
        }
        setAgentState('hunter', 'working', `${Math.min(idx, targets.length)}/${targets.length} sites · ${emailsFound} emails`);
      }
    };

    await Promise.all(Array.from({ length: Math.min(concurrency, targets.length) }, () => worker()));
    return { enriched, emailsFound, igFound };
  };

  const launchMission = async () => {
    abortRef.current = false;
    setRunning(true);
    setLogs([]);
    setQuoteCards([]);
    setAgents(INITIAL_AGENTS.map((a) => ({ ...a, status: 'idle' })));
    const missionDef = MISSIONS.find((m) => m.id === selectedMission);
    pushLog('Orchestrator', `Launching mission: ${missionDef?.title}`, 'gold');

    try {
      let targets = [];
      let pitchAngle = selectedMission === 'discovery_box' ? 'discovery_box' : 'no_moq';

      // STAGE 1: SCOUT OR CLOSER GATHERING
      if (selectedMission === 'city_blitz') {
        if (!googlePlacesConfigured) {
          pushLog('Orchestrator', 'Google Places API key is not configured yet. Connect key in Settings or run CRM Swarm instead.', 'error');
          setAgentState('scout', 'error', 'API Key needed');
          setRunning(false);
          return;
        }
        const cityObj = EU_CITIES[cityIdx] || EU_CITIES[0];
        const nicheObj = NICHES.find((n) => n.id === nicheId) || NICHES[0];
        const q = `${nicheObj.q[cityObj.lang] || nicheObj.q.en} ${cityObj.city}`;
        setAgentState('scout', 'working', `Scanning ${cityObj.city}...`);
        pushLog('Scout Agent', `Querying Google Places API (New): "${q}"`, 'info');

        const resp = await fetch(`${apiBase}/api/places/search`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: q, country_code: cityObj.code, language_code: cityObj.lang, page_size: Math.min(20, Math.max(batchSize + 4, 12)) }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          const msg = data?.detail?.message || data?.detail || `HTTP ${resp.status}`;
          pushLog('Scout Agent', `Halted cleanly without retry: ${msg}`, 'error');
          setAgentState('scout', 'error', 'Halted');
          setRunning(false);
          return;
        }
        const rawPlaces = data.results || [];
        targets = rawPlaces
          .filter((p) => (!skipPitched || !(getPitchedInfo && getPitchedInfo(p))))
          .slice(0, batchSize)
          .map((p) => ({
            id: `place-${p.place_id}`,
            place_id: p.place_id,
            name: p.name,
            country: cityObj.country,
            city: cityObj.city,
            language: cityObj.lang,
            client_type: (p.primary_type || '').toLowerCase().includes('wholesale') ? 'Wholesaler / B2B' : 'Physical Boutique',
            website: p.website || '',
            phone: p.phone || '',
            email: '',
            instagram: '',
            google_maps_uri: p.google_maps_uri || '',
            categories: p.suggested_categories || ['Home Decor & Objects'],
            focus_notes: `${p.primary_type || 'Boutique'} · ${p.address || cityObj.city}`,
            fit_score: p.fit_score || 86,
            stage: 'New',
            source: 'Swarm Scout (Google Places)',
          }));

        setAgentState('scout', 'done', `${targets.length} boutiques found`);
        pushLog('Scout Agent', `Found ${targets.length} high-fit boutiques in ${cityObj.city} (${cityObj.country}).`, 'success');
      } else if (selectedMission === 'crm_swarm' || selectedMission === 'discovery_box') {
        setAgentState('scout', 'working', 'Selecting EU targets...');
        let pool = prospects.filter((p) => crmCountry === 'All' || p.country === crmCountry);
        if (skipPitched) {
          pool = pool.filter((p) => !(getPitchedInfo && getPitchedInfo(p)));
        }
        if (selectedMission === 'discovery_box') {
          const boutiquesFirst = pool.filter((p) => (p.client_type || '').toLowerCase().includes('boutique') || (p.client_type || '').toLowerCase().includes('concept'));
          if (boutiquesFirst.length > 0) pool = [...boutiquesFirst, ...pool.filter((p) => !boutiquesFirst.includes(p))];
        }
        targets = pool.sort((a, b) => (b.fit_score || 0) - (a.fit_score || 0)).slice(0, batchSize);
        setAgentState('scout', 'done', `${targets.length} CRM leads queued`);
        pushLog('Scout Agent', `Selected top ${targets.length} untouched ${crmCountry === 'All' ? 'European' : crmCountry} prospects.`, 'success');
      } else if (selectedMission === 'closer_swarm') {
        pitchAngle = 'warm_followup';
        setAgentState('closer', 'working', 'Scanning live visitors & quotes...');
        let freshVisitors = visitorData;
        try {
          const vr = await fetch(`${apiBase}/api/visitors`);
          if (vr.ok) freshVisitors = await vr.json();
        } catch {}

        const quotes = freshVisitors?.quote_requests || [];
        setQuoteCards(quotes);
        const hotLeads = (freshVisitors?.summary?.hot_leads || []).filter((h) => h.is_named_boutique);

        const closerTargets = [];
        const seenNames = new Set();

        // 1. Named Catalogue Visitors first
        hotLeads.forEach((hv) => {
          const norm = String(hv.name || '').trim().toLowerCase();
          if (seenNames.has(norm)) return;
          seenNames.add(norm);
          const crmMatch = prospects.find((p) => String(p.name || '').trim().toLowerCase() === norm);
          closerTargets.push({
            ...(crmMatch || {
              id: `vis-${hv.name}`,
              name: hv.name,
              country: hv.country || 'Europe',
              city: hv.city || '',
              language: hv.country === 'FR' || hv.country === 'BE' ? 'fr' : 'en',
              categories: ['Lighting & Pendants', 'Home Decor & Objects'],
              fit_score: 96,
            }),
            _visitedDetail: (hv.items_viewed || []).slice(0, 2).join(', '),
            _hotBadge: `🔥 Visited Catalogue (${hv.visits} actions)`,
          });
        });

        // 2. Previously pitched leads due for follow-up
        Object.entries(pitchedMap || {}).forEach(([k, info]) => {
          if (!info?.name) return;
          const norm = String(info.name).trim().toLowerCase();
          if (seenNames.has(norm)) return;
          seenNames.add(norm);
          const crmMatch = prospects.find((p) => String(p.name || '').trim().toLowerCase() === norm);
          const daysAgo = info.pitchedAt ? Math.floor((Date.now() - new Date(info.pitchedAt).getTime()) / 86400000) : 0;
          closerTargets.push({
            ...(crmMatch || {
              id: k,
              name: info.name,
              country: 'Europe',
              language: 'en',
              categories: ['Home Decor & Objects'],
              fit_score: 90,
            }),
            _visitedDetail: `pitched ${daysAgo}d ago via ${info.channel}`,
            _hotBadge: daysAgo >= 4 ? `⏰ Day +${daysAgo} Follow-Up Due` : `📨 Follow-Up Ready (${daysAgo}d ago)`,
          });
        });

        targets = closerTargets.slice(0, batchSize);
        setAgentState('scout', 'done', `${quotes.length} quotes`);
        setAgentState('closer', 'done', `${targets.length} warm leads`);
        pushLog('Closer Agent', `Found ${quotes.length} Quote Bags and ${targets.length} warm visitors/follow-ups.`, 'success');
      }

      if (abortRef.current) {
        pushLog('Orchestrator', 'Mission paused by user.', 'error');
        setRunning(false);
        return;
      }

      if (targets.length === 0) {
        pushLog('Orchestrator', 'No eligible targets matched this filter. Try changing country/city or turning off "Skip Pitched".', 'info');
        setRunning(false);
        return;
      }

      // STAGE 2: HUNTER SWARM (Parallel Contact Enrichment)
      const needsHunt = targets.filter((t) => t.website && (!t.email || !t.instagram));
      if (needsHunt.length > 0) {
        setAgentState('hunter', 'working', `Hunting 0/${targets.length}...`);
        pushLog('Hunter Swarm', `Launching 4 parallel workers across ${needsHunt.length} boutique websites...`, 'info');
        const { enriched, emailsFound, igFound } = await runParallelEnrich(targets);
        targets = enriched;
        setAgentState('hunter', 'done', `+${emailsFound} emails · +${igFound} IG`);
        pushLog('Hunter Swarm', `Finished scraping: +${emailsFound} new emails & +${igFound} Instagram handles.`, 'success');
      } else {
        setAgentState('hunter', 'done', 'Contacts ready');
        pushLog('Hunter Swarm', 'All queued targets already have contact data or no website to scrape.', 'info');
      }

      if (abortRef.current) {
        setRunning(false);
        return;
      }

      // STAGE 3: CRAFT CURATOR (Match 3 Exact Marrakech Collective Pieces per Boutique)
      setAgentState('curator', 'working', `Matching ${catalogue.length} crafts...`);
      const curated = targets.map((lead) => ({
        ...lead,
        _matchedCards: matchCraftsForLead(lead.categories, lead._siteDescription || lead.focus_notes, catalogue),
      }));
      setAgentState('curator', 'done', `${curated.length * 3} pieces matched`);
      pushLog('Craft Curator', `Matched ${curated.length * 3} priced & category-aligned Marrakech craft cards.`, 'success');

      // STAGE 4: PITCH WRITER (Localized FR/EN/DE/ES Copy + ?ref= Tracking)
      setAgentState('writer', 'working', 'Drafting localized pitches...');
      const prepared = curated.map((lead) => ({
        ...lead,
        _angle: pitchAngle,
        _pitch: buildSwarmPitch(lead, lead._matchedCards, pitchAngle),
      }));
      setAgentState('writer', 'done', `${prepared.length} pitches ready`);
      pushLog('Pitch Writer', `Prepared ${prepared.length} personalized pitches with ?ref= visitor tracking.`, 'success');

      // Optional: Auto-save newly discovered Places into CRM
      if (selectedMission === 'city_blitz' && autoSaveCrm && onAddProspect) {
        let savedNow = 0;
        for (const lead of prepared) {
          if (lead.place_id && !savedPlaceIds?.has(lead.place_id)) {
            await onAddProspect({
              name: lead.name,
              country: lead.country,
              city: lead.city,
              client_type: lead.client_type,
              website: lead.website,
              email: lead.email,
              instagram: lead.instagram,
              phone: lead.phone,
              place_id: lead.place_id,
              google_maps_uri: lead.google_maps_uri,
              categories: lead.categories,
              focus_notes: lead.focus_notes,
              fit_score: lead.fit_score,
              language: lead.language,
              stage: 'New',
              source: 'Swarm Orchestrator',
            });
            savedNow++;
          }
        }
        if (savedNow > 0) pushLog('Orchestrator', `Auto-saved ${savedNow} enriched boutiques into your Cloud-Synced CRM.`, 'success');
      }

      setAgentState('closer', 'done', 'Launch Queue Ready');
      setMissionCards(prepared);
      pushLog('Orchestrator', `Mission Complete! ${prepared.length} boutiques ready in your 1-Click Launch Queue below.`, 'gold');
    } catch (err) {
      pushLog('Orchestrator', `Mission error: ${err.message}`, 'error');
    } finally {
      setRunning(false);
    }
  };

  const updateCardAngle = (idx, newAngle) => {
    setMissionCards((prev) =>
      prev.map((card, i) =>
        i === idx
          ? { ...card, _angle: newAngle, _pitch: buildSwarmPitch(card, card._matchedCards, newAngle) }
          : card
      )
    );
  };

  const readyEmailsCount = missionCards.filter((c) => Boolean(c.email)).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Orchestrator Command Header */}
      <div
        className="glass-card"
        style={{
          padding: 22,
          background:
            'linear-gradient(130deg, rgba(230,161,92,0.14) 0%, rgba(13,18,30,0.94) 50%, rgba(56,189,248,0.12) 100%)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
              <span className="badge badge-gold"><Cpu size={12} /> ATLAS SWARM ORCHESTRATOR</span>
              <span className="badge badge-emerald">5 LIVE SPECIALIST AGENTS</span>
              <span className="badge badge-sky"><ShieldCheck size={12} /> SPAM-SAFE HUMAN LAUNCH</span>
            </div>
            <h2 className="font-editorial" style={{ fontSize: '1.85rem', fontWeight: 700 }}>
              Autonomous B2B Agent Swarm &amp; Mission Commander
            </h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.86rem', marginTop: 3, maxWidth: 760 }}>
              Pick one mission — your Orchestrator runs <strong>Scout → Parallel Hunter Swarm → 150-Craft Curator → Multilingual Pitch Writer → Closer</strong> automatically and hands you a 1-click launch queue.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {missionCards.length > 0 && onLaunchPitchSwarm && (
              <button
                className="btn-secondary"
                style={{ borderColor: 'rgba(16,185,129,0.5)', color: '#6ee7b7' }}
                onClick={() => onLaunchPitchSwarm(missionCards)}
              >
                <Zap size={15} /> Open Rapid-Fire Studio ({missionCards.length})
              </button>
            )}
            {running ? (
              <button
                className="btn-secondary"
                style={{ borderColor: 'rgba(239,68,68,0.5)', color: '#fca5a5' }}
                onClick={() => {
                  abortRef.current = true;
                }}
              >
                <Square size={14} /> Stop Mission
              </button>
            ) : (
              <button className="btn-primary" onClick={launchMission}>
                <Play size={15} /> Launch Agent Swarm
              </button>
            )}
          </div>
        </div>

        {/* 5 Live Agent Topology Strip */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10, marginTop: 18 }}>
          {agents.map((ag) => {
            const Icon = ag.icon;
            const borderCol =
              ag.status === 'working'
                ? 'var(--gold)'
                : ag.status === 'done'
                ? 'rgba(16,185,129,0.55)'
                : ag.status === 'error'
                ? 'rgba(239,68,68,0.55)'
                : 'var(--border-subtle)';
            return (
              <div
                key={ag.id}
                className="glass-panel"
                style={{
                  padding: '11px 13px',
                  borderColor: borderCol,
                  background:
                    ag.status === 'working'
                      ? 'rgba(230,161,92,0.1)'
                      : ag.status === 'done'
                      ? 'rgba(16,185,129,0.08)'
                      : undefined,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: '0.82rem' }}>
                    <Icon size={14} color={ag.status === 'done' ? '#10b981' : 'var(--gold)'} className={ag.status === 'working' ? 'spin' : ''} />
                    {ag.name}
                  </span>
                  <span
                    className={`badge ${
                      ag.status === 'done'
                        ? 'badge-emerald'
                        : ag.status === 'working'
                        ? 'badge-gold'
                        : ag.status === 'error'
                        ? 'badge-crimson'
                        : 'badge-muted'
                    }`}
                    style={{ fontSize: '0.6rem', padding: '1px 6px' }}
                  >
                    {ag.status.toUpperCase()}
                  </span>
                </div>
                <div style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>{ag.role}</div>
                <div style={{ fontSize: '0.73rem', fontWeight: 700, color: ag.status === 'done' ? '#6ee7b7' : 'var(--gold-light)', marginTop: 5 }}>
                  {ag.metric}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Mission Selector + Controls + Live Console */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(330px, 1fr))', gap: 16 }}>
        {/* Left: Choose Mission & Parameters */}
        <div className="glass-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 800 }}>1. Select Swarm Mission</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
            {MISSIONS.map((m) => {
              const active = selectedMission === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedMission(m.id)}
                  style={{
                    textAlign: 'left',
                    padding: 13,
                    borderRadius: 12,
                    cursor: 'pointer',
                    background: active ? 'rgba(230,161,92,0.14)' : 'rgba(255,255,255,0.03)',
                    border: active ? `1px solid ${m.color}` : '1px solid var(--border-subtle)',
                    color: 'var(--text-main)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                    <strong style={{ fontSize: '0.86rem' }}>{m.title}</strong>
                  </div>
                  <span className="badge badge-muted" style={{ fontSize: '0.6rem', color: m.color, marginBottom: 6 }}>
                    {m.badge}
                  </span>
                  <p style={{ fontSize: '0.74rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>{m.desc}</p>
                </button>
              );
            })}
          </div>

          {/* Mission Parameters */}
          <div className="glass-panel" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--gold-light)' }}>2. Mission Parameters</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
              {selectedMission === 'city_blitz' && (
                <>
                  <div>
                    <label style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Target EU City</label>
                    <select className="input-dark" style={{ width: '100%' }} value={cityIdx} onChange={(e) => setCityIdx(Number(e.target.value))}>
                      {EU_CITIES.map((c, i) => (
                        <option key={c.city} value={i}>{c.city} ({c.country})</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Buyer Niche</label>
                    <select className="input-dark" style={{ width: '100%' }} value={nicheId} onChange={(e) => setNicheId(e.target.value)}>
                      {NICHES.map((n) => (
                        <option key={n.id} value={n.id}>{n.label}</option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              {(selectedMission === 'crm_swarm' || selectedMission === 'discovery_box') && (
                <div>
                  <label style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Target Country</label>
                  <select className="input-dark" style={{ width: '100%' }} value={crmCountry} onChange={(e) => setCrmCountry(e.target.value)}>
                    {countries.map((c) => (
                      <option key={c} value={c}>{c === 'All' ? 'All European Countries' : c}</option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Batch Size</label>
                <select className="input-dark" style={{ width: '100%' }} value={batchSize} onChange={(e) => setBatchSize(Number(e.target.value))}>
                  <option value={5}>5 Boutiques (Fast ~15s)</option>
                  <option value={8}>8 Boutiques (Recommended)</option>
                  <option value={12}>12 Boutiques (Deep Blitz)</option>
                  <option value={16}>16 Boutiques (Max)</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 4 }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                <input type="checkbox" checked={skipPitched} onChange={(e) => setSkipPitched(e.target.checked)} />
                Skip already PITCHED boutiques
              </label>
              {selectedMission === 'city_blitz' && (
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                  <input type="checkbox" checked={autoSaveCrm} onChange={(e) => setAutoSaveCrm(e.target.checked)} />
                  Auto-save enriched boutiques to Cloud CRM
                </label>
              )}
            </div>
          </div>
        </div>

        {/* Right: Live Orchestrator Telemetry Console */}
        <div className="glass-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 800 }}>Live Swarm Mission Log</h3>
            <span className="badge badge-sky">{running ? 'EXECUTING...' : `${logs.length} events`}</span>
          </div>
          <div
            style={{
              flex: 1,
              minHeight: 240,
              maxHeight: 330,
              overflowY: 'auto',
              background: 'rgba(5,8,15,0.75)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 12,
              padding: 12,
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              fontSize: '0.74rem',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            {logs.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', padding: 12 }}>
                Click <strong>Launch Agent Swarm</strong> to watch Scout, Hunter Swarm, Craft Curator, Pitch Writer &amp; Closer execute live in sequence.
              </div>
            ) : (
              logs.map((l) => (
                <div key={l.id} style={{ lineHeight: 1.45 }}>
                  <span style={{ color: '#64748b' }}>[{l.time}]</span>{' '}
                  <strong style={{ color: l.tone === 'gold' ? '#f6c48a' : l.tone === 'success' ? '#6ee7b7' : l.tone === 'error' ? '#fca5a5' : '#7dd3fc' }}>
                    {l.agentName}:
                  </strong>{' '}
                  <span style={{ color: '#e2e8f0' }}>{l.text}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Closer Quote Bags (when Closer Mission finds incoming Quote Bags) */}
      {quoteCards.length > 0 && (
        <div className="glass-card" style={{ padding: 18, borderColor: 'rgba(16,185,129,0.5)' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 800, color: '#6ee7b7', marginBottom: 10 }}>
            🛍️ Closer Agent Found {quoteCards.length} Incoming Quote Bag(s) Ready for Proforma Invoice
          </h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            {quoteCards.map((qr) => (
              <div key={qr.id} className="glass-panel" style={{ padding: 12, flex: '1 1 260px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <div>
                  <strong style={{ fontSize: '0.88rem' }}>{qr.buyer_name || qr.visitor_ref || 'Catalogue Buyer'}</strong>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    {qr.items?.length || 0} pieces · {qr.buyer_location || [qr.city, qr.country].filter(Boolean).join(', ')}
                  </div>
                </div>
                {onCreateProformaFromQuote && (
                  <button className="btn-primary" style={{ padding: '6px 11px', fontSize: '0.75rem' }} onClick={() => onCreateProformaFromQuote(qr)}>
                    <FileText size={13} /> → Proforma
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 1-Click Mission Launch Queue */}
      {missionCards.length > 0 && (
        <div className="glass-card" style={{ padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
            <div>
              <h3 style={{ fontSize: '1.08rem', fontWeight: 800 }}>
                ⚡ Swarm Launch Queue — {missionCards.length} Boutiques Prepared ({readyEmailsCount} Direct Emails Ready)
              </h3>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Each card includes 3 matched Marrakech crafts, localized pitch copy, and your tracked <code>?ref=</code> catalogue link.
              </p>
            </div>
            <button className="btn-ghost" style={{ fontSize: '0.76rem' }} onClick={() => setMissionCards([])}>
              Clear Queue
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 14 }}>
            {missionCards.map((card, idx) => {
              const pitched = getPitchedInfo ? getPitchedInfo(card) : null;
              const pitch = card._pitch || buildSwarmPitch(card, card._matchedCards, card._angle);
              const waHref = buildWhatsAppHref(card.phone || '', pitch.body);
              return (
                <div
                  key={`${card.id}-${idx}`}
                  className="glass-panel"
                  style={{
                    padding: 15,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 10,
                    borderColor: pitched ? 'rgba(16,185,129,0.55)' : 'var(--border-glass)',
                  }}
                >
                  <div>
                    {/* Card Header */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                      <div>
                        <strong style={{ fontSize: '0.94rem' }}>{card.name}</strong>
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                          {[card.city, card.country].filter(Boolean).join(', ')} · {pitch.lang.toUpperCase()}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        {pitched ? (
                          <span className="badge badge-emerald">✓ PITCHED ({pitched.channel})</span>
                        ) : (
                          <span className="badge badge-gold">Fit {card.fit_score || 90}</span>
                        )}
                      </div>
                    </div>

                    {card._hotBadge && (
                      <div style={{ marginTop: 6 }}>
                        <span className="badge badge-emerald" style={{ fontSize: '0.68rem' }}>{card._hotBadge}</span>
                      </div>
                    )}

                    {/* Contact Chips */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                      {card.email ? (
                        <span className="badge badge-sky" style={{ fontSize: '0.69rem' }}>✉ {card.email}</span>
                      ) : (
                        <span className="badge badge-muted" style={{ fontSize: '0.69rem' }}>No public email — use WA / IG / Form</span>
                      )}
                      {card.instagram && (
                        <a href={card.instagram} target="_blank" rel="noreferrer" className="badge badge-purple" style={{ fontSize: '0.69rem', textDecoration: 'none' }}>
                          <Instagram size={11} /> IG
                        </a>
                      )}
                      {card.website && (
                        <a href={card._contactUrl || card.website} target="_blank" rel="noreferrer" className="badge badge-muted" style={{ fontSize: '0.69rem', textDecoration: 'none' }}>
                          <Globe size={11} /> Site
                        </a>
                      )}
                    </div>

                    {/* 3 Curated Marrakech Craft Thumbnails */}
                    {card._matchedCards?.length > 0 && (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginTop: 10 }}>
                        {card._matchedCards.map((mc) => (
                          <div key={mc.id} style={{ background: 'rgba(255,255,255,0.04)', borderRadius: 8, overflow: 'hidden', border: '1px solid var(--border-subtle)' }}>
                            <img src={mc.web_image} alt={mc.title_en} style={{ width: '100%', height: 64, objectFit: 'cover', display: 'block' }} />
                            <div style={{ padding: '4px 5px', fontSize: '0.63rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: 'var(--text-secondary)' }}>
                              {mc.min_price_eur ? `${mc.min_price_eur}€ · ` : ''}{mc.title_en}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Pitch Angle Switcher */}
                    <div style={{ display: 'flex', gap: 5, marginTop: 10, flexWrap: 'wrap' }}>
                      {[
                        { id: 'no_moq', label: 'No-MOQ' },
                        { id: 'discovery_box', label: '€240 Box' },
                        { id: 'warm_followup', label: 'Follow-Up' },
                      ].map((ang) => (
                        <button
                          key={ang.id}
                          type="button"
                          onClick={() => updateCardAngle(idx, ang.id)}
                          style={{
                            padding: '3px 8px',
                            borderRadius: 999,
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            border: card._angle === ang.id ? '1px solid var(--gold)' : '1px solid var(--border-subtle)',
                            background: card._angle === ang.id ? 'rgba(230,161,92,0.18)' : 'transparent',
                            color: card._angle === ang.id ? 'var(--gold-light)' : 'var(--text-muted)',
                          }}
                        >
                          {ang.label}
                        </button>
                      ))}
                    </div>

                    {/* Pitch Preview */}
                    <div
                      style={{
                        marginTop: 8,
                        padding: 8,
                        borderRadius: 8,
                        background: 'rgba(0,0,0,0.28)',
                        fontSize: '0.71rem',
                        color: 'var(--text-secondary)',
                        maxHeight: 92,
                        overflowY: 'auto',
                        whiteSpace: 'pre-wrap',
                      }}
                    >
                      {pitch.body}
                    </div>
                  </div>

                  {/* 1-Click Send Actions */}
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', paddingTop: 6, borderTop: '1px solid var(--border-subtle)' }}>
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => {
                        if (pitched && !window.confirm(`Already pitched "${card.name}" via ${pitched.channel}. Send WhatsApp again?`)) {
                          e.preventDefault();
                          return;
                        }
                        if (onMarkPitched) onMarkPitched(card, 'WhatsApp');
                      }}
                      className="btn-secondary"
                      style={{ flex: 1, padding: '6px 9px', fontSize: '0.74rem', textDecoration: 'none', borderColor: 'rgba(16,185,129,0.45)', color: '#6ee7b7' }}
                    >
                      <MessageSquare size={13} /> WA Pitch
                    </a>
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ flex: 1, padding: '6px 9px', fontSize: '0.74rem' }}
                      onClick={() => {
                        if (pitched && !window.confirm(`Already pitched "${card.name}" via ${pitched.channel}. Pitch again?`)) return;
                        if (card.email) {
                          if (onMarkPitched) onMarkPitched(card, 'Gmail');
                          launchSmartEmail({ to: card.email, subject: pitch.subject, body: pitch.body });
                        } else if (onOpenOutreach) {
                          onOpenOutreach(card);
                        }
                      }}
                    >
                      <Mail size={13} /> {card.email ? (mobile ? 'Gmail App' : 'Send Email') : 'Open Studio'}
                    </button>
                    {onOpenOutreach && (
                      <button
                        type="button"
                        className="btn-ghost"
                        style={{ padding: '6px 8px', border: '1px solid var(--border-subtle)' }}
                        onClick={() => onOpenOutreach(card)}
                        title="Customize in 10X Pitch Studio"
                      >
                        <Send size={13} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
