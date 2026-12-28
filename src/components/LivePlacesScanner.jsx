import React, { useState, useRef, useEffect } from 'react';
import {
  Radar, Search, MapPin, Star, Globe, Phone, PlusCircle, Check,
  AlertTriangle, KeyRound, ExternalLink, RefreshCw, Sparkles, Square,
  Mail, MessageSquare, Send, X, Trash2, Instagram
} from 'lucide-react';
import { launchSmartEmail, buildWhatsAppHref, isMobileDevice } from '../utils/outreachHelpers.js';
import { isCorporateChain, classifyPhone, calculateClosingScore, getTrackedCatalogueUrl } from '../utils/prospectScoring.js';

const CRAFT_NICHES = [
  { id: 'concept', label: 'Boho & Artisan Concept Stores', templates: { fr: 'concept store décoration artisanale', en: 'artisan homeware concept store', nl: 'boho interieur concept store', de: 'Boho Interior Concept Store', es: 'concept store decoración artesanal', it: 'concept store arredamento artigianale' } },
  { id: 'moroccan', label: 'Moroccan & Oriental Decor', templates: { fr: 'décoration marocaine artisanat', en: 'Moroccan home decor', nl: 'Marokkaanse woonaccessoires', de: 'Marokkanische Deko', es: 'decoración marroquí artesanía', it: 'artigianato marocchino arredamento' } },
  { id: 'rugs', label: 'Rugs, Kilims & Textiles', templates: { fr: 'boutique tapis berbères kilim', en: 'handmade rugs kilim boutique', nl: 'berber tapijten winkel', de: 'Berberteppiche Boutique', es: 'tienda alfombras artesanales', it: 'negozio tappeti berberi artigianali' } },
  { id: 'ceramics', label: 'Ceramics & Tableware', templates: { fr: 'boutique céramique artisanale vaisselle', en: 'handmade ceramics pottery shop', nl: 'handgemaakt keramiek winkel', de: 'handgemachte Keramik Boutique', es: 'tienda cerámica artesanal', it: 'negozio ceramiche artigianali' } },
  { id: 'wholesale', label: 'Home Decor Wholesalers', templates: { fr: 'grossiste décoration maison', en: 'home decor wholesaler showroom', nl: 'groothandel woonaccessoires', de: 'Großhandel Wohnaccessoires Deko', es: 'mayorista decoración hogar', it: 'ingrosso arredamento casa' } },
];

const EU_CITY_PRESETS = [
  { city: 'Paris', country: 'France', code: 'FR', lang: 'fr' },
  { city: 'Marseille', country: 'France', code: 'FR', lang: 'fr' },
  { city: 'Lyon', country: 'France', code: 'FR', lang: 'fr' },
  { city: 'Bordeaux', country: 'France', code: 'FR', lang: 'fr' },
  { city: 'London', country: 'United Kingdom', code: 'GB', lang: 'en' },
  { city: 'Amsterdam', country: 'Netherlands', code: 'NL', lang: 'nl' },
  { city: 'Antwerp', country: 'Belgium', code: 'BE', lang: 'nl' },
  { city: 'Brussels', country: 'Belgium', code: 'BE', lang: 'fr' },
  { city: 'Berlin', country: 'Germany', code: 'DE', lang: 'de' },
  { city: 'Munich', country: 'Germany', code: 'DE', lang: 'de' },
  { city: 'Barcelona', country: 'Spain', code: 'ES', lang: 'es' },
  { city: 'Madrid', country: 'Spain', code: 'ES', lang: 'es' },
  { city: 'Rome', country: 'Italy', code: 'IT', lang: 'it' },
  { city: 'Milan', country: 'Italy', code: 'IT', lang: 'it' },
  { city: 'Copenhagen', country: 'Denmark', code: 'DK', lang: 'en' },
  { city: 'Stockholm', country: 'Sweden', code: 'SE', lang: 'en' },
  { city: 'Zurich', country: 'Switzerland', code: 'CH', lang: 'de' },
  { city: 'Lisbon', country: 'Portugal', code: 'PT', lang: 'en' },
];

const ALL_NICHES_OPTION = { id: 'all', label: 'All Niches (5)' };
const ALL_CITIES_OPTION = { city: 'All EU Cities', country: 'Europe', code: 'EU', lang: 'en' };

const buildPresetQuery = (preset, niche) => {
  if (preset.code === 'EU' && niche.id === 'all') {
    return 'Batch Scan: All 18 European Cities × All 5 Buyer Niches (90 live queries)';
  }
  if (preset.code === 'EU') {
    return `Batch Scan: "${niche.label}" across all 18 European Cities`;
  }
  if (niche.id === 'all') {
    return `Batch Scan: All 5 Buyer Niches in ${preset.city} (${preset.country})`;
  }
  const base = niche.templates[preset.lang] || niche.templates.en;
  return `${base} ${preset.city}`;
};

const SESSION_STORAGE_KEY = 'atlas_live_scan_session_v1';

export default function LivePlacesScanner({
  apiBase,
  googlePlacesConfigured,
  onOpenSettings,
  onSaveProspect,
  onBatchSendToCrm,
  onOpenOutreach,
  savedPlaceIds,
  isKnownInCrm,
  scannerState,
  setScannerState,
  externalScanTrigger,
  getPitchedInfo,
  onMarkPitched,
  onUnmarkPitched,
}) {
  const [selectedPreset, setSelectedPreset] = useState(EU_CITY_PRESETS[0]);
  const [selectedNiche, setSelectedNiche] = useState(CRAFT_NICHES[0]);
  const [query, setQuery] = useState(buildPresetQuery(EU_CITY_PRESETS[0], CRAFT_NICHES[0]));
  const [loading, setLoading] = useState(false);
  const [batchSending, setBatchSending] = useState(false);
  const [batchToast, setBatchToast] = useState('');
  const [error, setError] = useState(null);

  const results = Array.isArray(scannerState?.results) ? scannerState.results : [];
  const nextPageToken = scannerState?.nextPageToken || null;

  const setResults = (updater) => {
    if (!setScannerState) return;
    setScannerState((prev) => {
      const curList = Array.isArray(prev?.results) ? prev.results : [];
      const nextList = typeof updater === 'function' ? updater(curList) : updater;
      return {
        ...(prev || {}),
        results: Array.isArray(nextList) ? nextList : [],
        updatedAt: new Date().toISOString(),
      };
    });
  };

  const setNextPageToken = (token) => {
    if (!setScannerState) return;
    setScannerState((prev) => ({
      ...(prev || { results: [] }),
      nextPageToken: token || null,
      updatedAt: new Date().toISOString(),
    }));
  };

  const [hideSaved, setHideSaved] = useState(true);
  const [hidePitched, setHidePitched] = useState(false);
  const [savingId, setSavingId] = useState(null);
  const [enrichingId, setEnrichingId] = useState(null);
  const [lastQueryKey, setLastQueryKey] = useState('');
  const [scanProgress, setScanProgress] = useState(null);
  const stopRequestedRef = useRef(false);

  const enrichPlaceCard = async (place) => {
    if (!place.website) return null;
    setEnrichingId(place.place_id);
    try {
      const resp = await fetch(`${apiBase}/api/enrich/website`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ website: place.website }),
      });
      if (!resp.ok) return null;
      const data = await resp.json();
      const updated = {
        ...place,
        _email: data.email || place._email || '',
        _emailConfidence: data.email_confidence || 'none',
        _instagram: data.instagram || place._instagram || '',
        _contactUrl: data.contact_url || place._contactUrl || place.website,
        _siteDescription: data.site_description || '',
        suggested_categories: data.detected_crafts?.length ? data.detected_crafts : place.suggested_categories,
        phone: place.phone || data.whatsapp || '',
        _enriched: true,
      };
      setResults((prev) => prev.map((p) => (p.place_id === place.place_id ? updated : p)));
      return updated;
    } catch {
      return null;
    } finally {
      setEnrichingId(null);
    }
  };

  // Smart Email Pitch: auto-hunts email FIRST if missing, never opens an empty Gmail!
  // On Mobile -> opens native Gmail/Mail App via mailto:. On Laptop -> opens Gmail Web Compose.
  const handleSmartEmailPitch = async (place) => {
    const existingPitch = getPitchedInfo ? getPitchedInfo(place) : null;
    if (existingPitch && !window.confirm(`You already pitched "${place.name}" via ${existingPitch.channel}. Pitch again?`)) {
      return;
    }
    let target = place;
    if (!target._email && !target._enriched && target.website) {
      const hunted = await enrichPlaceCard(target);
      if (hunted) target = hunted;
    }
    const pitch = buildQuickPitch(target);
    if (target._email) {
      if (onMarkPitched) onMarkPitched(target, 'Gmail');
      launchSmartEmail({ to: target._email, subject: pitch.subject, body: pitch.body });
    } else if (onOpenOutreach) {
      // No public email found — open Pitch Studio showing Contact Form, IG DM & WhatsApp instead of empty Gmail!
      onOpenOutreach({
        id: target.place_id,
        name: target.name,
        country: target._country || (selectedPreset.country === 'Europe' ? 'Europe' : selectedPreset.country),
        city: target._city || '',
        phone: target.phone || '',
        email: '',
        instagram: target._instagram || '',
        website: target._contactUrl || target.website || '',
        language: target._lang || selectedPreset.lang || 'en',
        categories: target.suggested_categories || ['Home Decor & Objects'],
        focus_notes: target._siteDescription || target.primary_type || '',
      });
    }
  };

  const lastTriggerRef = useRef(null);

  // Allow Atlas Copilot AI Manager to orchestrate a live scan directly
  useEffect(() => {
    if (!externalScanTrigger || externalScanTrigger.id === lastTriggerRef.current) return;
    lastTriggerRef.current = externalScanTrigger.id;
    const preset =
      externalScanTrigger.city === 'All EU Cities'
        ? ALL_CITIES_OPTION
        : EU_CITY_PRESETS.find((c) => c.city.toLowerCase() === String(externalScanTrigger.city || '').toLowerCase()) ||
          EU_CITY_PRESETS[0];
    const niche =
      externalScanTrigger.nicheId === 'all'
        ? ALL_NICHES_OPTION
        : CRAFT_NICHES.find((n) => n.id === externalScanTrigger.nicheId) || CRAFT_NICHES[0];

    setSelectedPreset(preset);
    setSelectedNiche(niche);
    const builtQ = buildPresetQuery(preset, niche);
    setQuery(builtQ);
    if (preset.code !== 'EU' && niche.id !== 'all') {
      runSearch(null, { ...preset, query: builtQ });
    }
  }, [externalScanTrigger]);

  const dismissCard = (placeId) => {
    setResults((prev) => prev.filter((p) => p.place_id !== placeId));
  };

  const clearResults = () => {
    setResults([]);
    setNextPageToken(null);
    setError(null);
    try {
      localStorage.removeItem('atlas_live_scan_cloud_v1');
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {}
  };

  const visibleResults = results.filter((p) => {
    if (isCorporateChain(p.name, p.website)) return false;
    if (hideSaved && (savedPlaceIds.has(p.place_id) || (isKnownInCrm && isKnownInCrm(p)))) return false;
    if (hidePitched && getPitchedInfo && getPitchedInfo(p)) return false;
    return true;
  });

  const pitchedInQueue = visibleResults.filter((p) => Boolean(getPitchedInfo && getPitchedInfo(p)));

  const handleBatchSendPitched = async (targets, modeLabel) => {
    if (!onBatchSendToCrm || targets.length === 0) return;
    setBatchSending(true);
    try {
      const normalized = targets.map((place) => ({
        ...place,
        country: place._country || (selectedPreset.country === 'Europe' ? 'Europe' : selectedPreset.country),
        city: place._city || (selectedPreset.city === 'All EU Cities' ? '' : selectedPreset.city),
        email: place._email || '',
        instagram: place._instagram || '',
        language: place._lang || selectedPreset.lang || 'en',
        categories: place.suggested_categories || ['Home Decor & Objects'],
        client_type: (place.primary_type || '').toLowerCase().includes('wholesale')
          ? 'Wholesaler / B2B'
          : 'Boutique Indépendante',
        focus_notes: `Scout EU (${place.primary_type || 'Boutique'}) · ${place.address || ''}`,
        source: 'Live Scout (Pitched)',
      }));
      const count = await onBatchSendToCrm(normalized, modeLabel);
      const sentIds = new Set(targets.map((t) => t.place_id));
      setResults((prev) => prev.filter((p) => !sentIds.has(p.place_id)));
      setBatchToast(`✅ ${count} prospect(s) envoyés au CRM Cloud ! Ils ne réapparaîtront plus dans vos prochains scouts.`);
      setTimeout(() => setBatchToast(''), 4500);
    } finally {
      setBatchSending(false);
    }
  };

  const isBatchMode = selectedPreset.code === 'EU' || selectedNiche.id === 'all';

  const runBatchScan = async () => {
    const targetCities = selectedPreset.code === 'EU' ? EU_CITY_PRESETS : [selectedPreset];
    const targetNiches = selectedNiche.id === 'all' ? CRAFT_NICHES : [selectedNiche];

    const jobs = [];
    for (const c of targetCities) {
      for (const n of targetNiches) {
        jobs.push({
          cityPreset: c,
          niche: n,
          query: `${n.templates[c.lang] || n.templates.en} ${c.city}`,
        });
      }
    }

    stopRequestedRef.current = false;
    setLoading(true);
    setError(null);
    setResults([]);
    setNextPageToken(null);

    const seenIds = new Set();
    let collected = [];

    for (let i = 0; i < jobs.length; i++) {
      if (stopRequestedRef.current) break;
      // Polite 1.2s pacing between consecutive queries to avoid burst QPS rate limits
      if (i > 0) {
        await new Promise((r) => setTimeout(r, 1200));
        if (stopRequestedRef.current) break;
      }
      const job = jobs[i];
      setScanProgress({
        current: i + 1,
        total: jobs.length,
        label: `${job.niche.label} · ${job.cityPreset.city} (${job.cityPreset.code})`,
      });

      try {
        const resp = await fetch(`${apiBase}/api/places/search`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: job.query,
            country_code: job.cityPreset.code,
            language_code: job.cityPreset.lang || 'en',
            page_size: 10,
          }),
        });
        const rawText = await resp.text();
        let data = {};
        try {
          data = JSON.parse(rawText);
        } catch {
          setError(`Stopped at scan ${i + 1}/${jobs.length}: non-JSON response (HTTP ${resp.status}).`);
          break;
        }
        if (!resp.ok) {
          const detail = data?.detail;
          const upstreamMsg = detail?.upstream?.error?.message || '';
          setError(
            `Halted at scan ${i + 1}/${jobs.length} (HTTP ${resp.status}): ` +
              (upstreamMsg || (typeof detail === 'object' ? detail.message || JSON.stringify(detail) : detail || `HTTP ${resp.status}`))
          );
          break;
        }

        const fresh = (data.places || [])
          .filter(
            (p) =>
              p.place_id &&
              !seenIds.has(p.place_id) &&
              !isCorporateChain(p.name, p.website) &&
              !(isKnownInCrm && isKnownInCrm(p)) &&
              !(getPitchedInfo && getPitchedInfo(p))
          )
          .map((p) => {
            seenIds.add(p.place_id);
            return {
              ...p,
              _city: job.cityPreset.city,
              _country: job.cityPreset.country,
              _lang: job.cityPreset.lang || 'en',
            };
          });

        if (fresh.length > 0) {
          collected = [...collected, ...fresh];
          setResults(collected);
        }
      } catch (err) {
        setError(`Scan stopped at ${i + 1}/${jobs.length}: ${err.message}`);
        break;
      }
    }

    setScanProgress(null);
    setLoading(false);
  };

  const runSearch = async (pageToken = null, customPreset = null) => {
    if (!pageToken && isBatchMode && !customPreset) {
      await runBatchScan();
      return;
    }

    const preset = customPreset || selectedPreset;
    const q = (customPreset ? customPreset.query : query).trim();
    if (!q) return;

    const dedupeKey = `${q}::${preset.code}::${pageToken || 'p1'}`;
    if (loading) return;
    if (error && lastQueryKey === dedupeKey && !pageToken) {
      setError(null);
    }

    setLoading(true);
    setError(null);
    setLastQueryKey(dedupeKey);

    try {
      const resp = await fetch(`${apiBase}/api/places/search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: q,
          country_code: preset.code === 'EU' ? undefined : preset.code,
          language_code: preset.lang || 'en',
          page_size: 12,
          page_token: pageToken || undefined,
        }),
      });
      const rawText = await resp.text();
      let data = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        setError(`Places API returned non-JSON response (HTTP ${resp.status}). Refresh the page or check backend status.`);
        return;
      }
      if (!resp.ok) {
        const detail = data?.detail;
        const upstreamMsg = detail?.upstream?.error?.message || '';
        setError(
          `HTTP ${resp.status}: ` +
            (upstreamMsg || (typeof detail === 'object' ? detail.message || JSON.stringify(detail) : detail || `HTTP ${resp.status}`))
        );
        return;
      }

      const tagged = (data.places || [])
        .filter(
          (p) =>
            p.place_id &&
            !isCorporateChain(p.name, p.website) &&
            !(isKnownInCrm && isKnownInCrm(p)) &&
            !(getPitchedInfo && getPitchedInfo(p))
        )
        .map((p) => ({
          ...p,
          _city: preset.city,
          _country: preset.country,
          _lang: preset.lang || 'en',
        }));

      if (pageToken) {
        setResults((prev) => {
          const seen = new Set(prev.map((x) => x.place_id));
          return [...prev, ...tagged.filter((x) => !seen.has(x.place_id))];
        });
      } else {
        setResults(tagged);
      }
      setNextPageToken(data.next_page_token || null);
    } catch (err) {
      setError(`Backend unreachable (${err.message}). Make sure the Atlas Craft Radar Python backend is running on port 8095.`);
    } finally {
      setLoading(false);
    }
  };

  const buildQuickPitch = (place) => {
    const lang = place._lang || selectedPreset.lang || 'en';
    const country = place._country || (selectedPreset.country === 'Europe' ? 'Europe' : selectedPreset.country);
    const cats = (place.suggested_categories || ['Moroccan handmade crafts']).slice(0, 3).join(', ');
    const catUrl = `https://marrakech-collective-catalogue.vercel.app/?ref=${encodeURIComponent(place.name || 'Boutique')}`;
    const sig =
      'Hassan Tiguidda — The Marrakech Collective (Marrakech, Morocco)\n' +
      'WhatsApp / Tel: +212 632 155 430 | Email: tiguidda76@gmail.com';

    if (lang === 'fr') {
      return {
        subject: `Sourcing & créations artisanales du Maroc pour ${place.name} · The Marrakech Collective`,
        body:
          `Bonjour l'équipe de ${place.name},\n\n` +
          `Nous apprécions beaucoup votre sélection (${cats}).\n\n` +
          `Basés à Marrakech (The Marrakech Collective), nous accompagnons les boutiques et professionnels dans le sourcing et la fabrication sur commande d'artisanat marocain avec notre réseau de maîtres artisans (sans stock, délai habituel 2 à 3 semaines selon les pièces, moyennes et grandes quantités, expédition vers ${country} chiffrée sur devis).\n\n` +
          `Catalogue de référence : ${catUrl}\n\n` +
          `Bien cordialement,\n${sig}`,
      };
    }
    return {
      subject: `Moroccan Craft Sourcing & Made-to-Order Collections for ${place.name} · The Marrakech Collective`,
      body:
        `Hello ${place.name} Team,\n\n` +
        `We admire your curated selection (${cats}).\n\n` +
        `Based in Marrakech (The Marrakech Collective), we partner with boutiques and wholesalers to source and produce made-to-order Moroccan homeware with local master artisans (no off-the-shelf stock, typical 2–3+ weeks production, medium & bulk B2B orders, export shipping to ${country} quoted per order).\n\n` +
        `Reference Catalogue: ${catUrl}\n\n` +
        `Warm regards,\n${sig}`,
    };
  };

  const handleSave = async (place) => {
    setSavingId(place.place_id);
    try {
      await onSaveProspect({
        name: place.name,
        country: place._country || (selectedPreset.country === 'Europe' ? 'Europe' : selectedPreset.country),
        city: place._city || (selectedPreset.city === 'All EU Cities' ? '' : selectedPreset.city),
        client_type: (place.primary_type || '').toLowerCase().includes('wholesale')
          ? 'Wholesaler / B2B'
          : 'Physical Boutique',
        website: place.website || '',
        email: place._email || '',
        instagram: place._instagram || '',
        phone: place.phone || '',
        place_id: place.place_id,
        google_maps_uri: place.google_maps_uri || '',
        categories: place.suggested_categories || ['Home Decor & Objects'],
        focus_notes: `Discovered via Live Places Radar (${place.primary_type || 'Boutique'}) · ${place.address || ''}`,
        fit_score: place.fit_score || 85,
        language: place._lang || selectedPreset.lang || 'en',
        stage: 'New',
        source: 'Google Places API (New)',
      });
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Header + API Status */}
      <div className="glass-card" style={{ padding: 22 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
              <span className="badge badge-sky">GOOGLE PLACES API (NEW)</span>
              {googlePlacesConfigured ? (
                <span className="badge badge-emerald">API KEY ACTIVE</span>
              ) : (
                <span className="badge badge-crimson">API KEY NEEDED</span>
              )}
            </div>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 800 }}>Live European Boutique & Wholesaler Radar</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.86rem', marginTop: 4, maxWidth: 740 }}>
              Scan any European city live to discover hundreds of home decor boutiques, boho concept stores, rug
              galleries, and craft wholesalers—then save high-fit buyers straight into your CRM pipeline.
            </p>
          </div>
          <button className="btn-secondary" onClick={onOpenSettings}>
            <KeyRound size={15} />
            {googlePlacesConfigured ? 'Update API Key' : 'Connect Google Places Key'}
          </button>
        </div>

        {!googlePlacesConfigured && (
          <div
            style={{
              marginTop: 16,
              padding: '14px 16px',
              borderRadius: 12,
              background: 'rgba(230, 161, 92, 0.1)',
              border: '1px solid rgba(230, 161, 92, 0.35)',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', maxWidth: 700 }}>
              <strong style={{ color: 'var(--gold-light)' }}>Quickstart (30 seconds, no billing card required):</strong>{' '}
              Generate a free Google <strong>Maps Demo Key</strong> for prototyping, or create a production{' '}
              <strong>Places API (New)</strong> key in Google Cloud Console, then click <em>Connect Google Places Key</em>.
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <a
                href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentskills_v1"
                target="_blank"
                rel="noreferrer"
                className="btn-primary"
                style={{ textDecoration: 'none' }}
              >
                Get Free Maps Demo Key <ExternalLink size={14} />
              </a>
              <a
                href="https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentskills_v1"
                target="_blank"
                rel="noreferrer"
                className="btn-secondary"
                style={{ textDecoration: 'none' }}
              >
                Google Cloud Console <ExternalLink size={14} />
              </a>
            </div>
          </div>
        )}

        {/* Niche Selector */}
        <div style={{ marginTop: 18 }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>
            1. Select Buyer Niche (High-Yield Queries)
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
            {[ALL_NICHES_OPTION, ...CRAFT_NICHES].map((n) => {
              const active = selectedNiche.id === n.id;
              return (
                <button
                  key={n.id}
                  onClick={() => {
                    setSelectedNiche(n);
                    setQuery(buildPresetQuery(selectedPreset, n));
                  }}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 999,
                    border: active ? '1px solid #38bdf8' : '1px solid rgba(148,163,184,0.2)',
                    background: active ? 'rgba(56,189,248,0.18)' : 'rgba(255,255,255,0.03)',
                    color: active ? '#7dd3fc' : 'var(--text-secondary)',
                    fontSize: '0.79rem',
                    fontWeight: n.id === 'all' ? 700 : 600,
                    cursor: 'pointer',
                  }}
                >
                  {n.id === 'all' ? '⚡ ' : ''}{n.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* City Preset Pills */}
        <div style={{ marginTop: 14 }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>
            2. Select European City ({EU_CITY_PRESETS.length} Hubs × {CRAFT_NICHES.length} Niches = {EU_CITY_PRESETS.length * CRAFT_NICHES.length} Scans)
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
            {[ALL_CITIES_OPTION, ...EU_CITY_PRESETS].map((p) => {
              const active = selectedPreset.city === p.city;
              return (
                <button
                  key={p.city}
                  onClick={() => {
                    setSelectedPreset(p);
                    setQuery(buildPresetQuery(p, selectedNiche));
                  }}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 999,
                    border: active ? '1px solid var(--gold)' : '1px solid rgba(148,163,184,0.2)',
                    background: active ? 'rgba(230,161,92,0.2)' : 'rgba(255,255,255,0.03)',
                    color: active ? 'var(--gold-light)' : 'var(--text-secondary)',
                    fontSize: '0.79rem',
                    fontWeight: p.code === 'EU' ? 700 : 600,
                    cursor: 'pointer',
                  }}
                >
                  {p.code === 'EU' ? '🌍 ' : ''}{p.city} <span style={{ opacity: 0.65 }}>({p.code === 'EU' ? '18' : p.code})</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Search Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSearch(null);
          }}
          style={{ display: 'flex', gap: 10, marginTop: 16, flexWrap: 'wrap' }}
        >
          <div style={{ position: 'relative', flex: '1 1 320px' }}>
            <Search size={16} color="#94a3b8" style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              className="input-dark"
              value={query}
              readOnly={isBatchMode}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g., Moroccan rugs & ceramics boutique Paris, boho concept store Berlin..."
              style={{ width: '100%', paddingLeft: 38, opacity: isBatchMode ? 0.85 : 1 }}
            />
          </div>
          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? <RefreshCw size={15} className="spin" /> : <Radar size={15} />}
            {loading
              ? (scanProgress ? `Scanning ${scanProgress.current}/${scanProgress.total}...` : 'Scanning Live...')
              : (isBatchMode ? 'Run Multi-Scan Batch' : 'Run Live Places Scan')}
          </button>
          {loading && isBatchMode && (
            <button
              type="button"
              className="btn-secondary"
              style={{ borderColor: 'rgba(239,68,68,0.5)', color: '#fca5a5' }}
              onClick={() => {
                stopRequestedRef.current = true;
              }}
            >
              <Square size={14} /> Stop Scan
            </button>
          )}
        </form>

        {scanProgress && (
          <div style={{ marginTop: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: 5 }}>
              <span>Scanning: <strong>{scanProgress.label}</strong></span>
              <span>{scanProgress.current} / {scanProgress.total} ({results.length} unique shops found)</span>
            </div>
            <div style={{ height: 7, borderRadius: 99, background: 'rgba(148,163,184,0.16)', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${Math.round((scanProgress.current / scanProgress.total) * 100)}%`,
                  height: '100%',
                  background: 'linear-gradient(90deg, #e6a15c, #38bdf8)',
                  transition: 'width 0.25s ease',
                }}
              />
            </div>
          </div>
        )}

        {error && (
          <div
            style={{
              marginTop: 14,
              padding: '12px 14px',
              borderRadius: 10,
              background: 'rgba(239, 68, 68, 0.12)',
              border: '1px solid rgba(239, 68, 68, 0.35)',
              color: '#fecaca',
              fontSize: '0.84rem',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <AlertTriangle size={18} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Live Results Grid */}
      {results.length > 0 && (
        <div className="glass-card" style={{ padding: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 700 }}>
                  Live Discovery Queue ({visibleResults.length} pending · {pitchedInQueue.length} pitched)
                </h3>
                <span className="badge badge-sky">☁️ FIXÉ PC ↔ MOBILE (0 QUOTA PERDU)</span>
              </div>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Results stay synced in the cloud even if you close the tab or open from your phone. Already-CRM &amp; pitched shops are auto-excluded on future scans.
              </p>
              {batchToast && (
                <div style={{ marginTop: 6, fontSize: '0.8rem', fontWeight: 700, color: '#6ee7b7' }}>{batchToast}</div>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              {pitchedInQueue.length > 0 && (
                <button
                  type="button"
                  disabled={batchSending}
                  onClick={() => handleBatchSendPitched(pitchedInQueue, 'Scout Pitched')}
                  style={{
                    padding: '7px 12px',
                    borderRadius: 8,
                    border: '1px solid #10b981',
                    background: 'rgba(16,185,129,0.2)',
                    color: '#6ee7b7',
                    fontWeight: 800,
                    fontSize: '0.77rem',
                    cursor: batchSending ? 'wait' : 'pointer',
                  }}
                >
                  ✅ Send Pitched to CRM ({pitchedInQueue.length})
                </button>
              )}
              {visibleResults.length > 0 && (
                <button
                  type="button"
                  disabled={batchSending}
                  onClick={() => {
                    if (
                      window.confirm(
                        `Mark all ${visibleResults.length} visible prospects as PITCHED and move them to your Cloud CRM (so they never appear again in future scouts)?`
                      )
                    ) {
                      handleBatchSendPitched(visibleResults, 'All Pitched');
                    }
                  }}
                  style={{
                    padding: '7px 13px',
                    borderRadius: 8,
                    border: 'none',
                    background: 'linear-gradient(135deg, #10b981, #059669)',
                    color: '#042f2e',
                    fontWeight: 900,
                    fontSize: '0.77rem',
                    cursor: batchSending ? 'wait' : 'pointer',
                  }}
                >
                  {batchSending ? '⏳ Sending...' : `🏁 All Pitched → CRM (${visibleResults.length})`}
                </button>
              )}
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={hideSaved}
                  onChange={(e) => setHideSaved(e.target.checked)}
                />
                Hide saved
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={hidePitched}
                  onChange={(e) => setHidePitched(e.target.checked)}
                />
                Hide pitched
              </label>
              {nextPageToken && (
                <button className="btn-secondary" disabled={loading} onClick={() => runSearch(nextPageToken)}>
                  {loading ? <RefreshCw size={14} className="spin" /> : <Sparkles size={14} />}
                  Load More Results
                </button>
              )}
              <button className="btn-ghost" style={{ color: '#fca5a5', border: '1px solid rgba(239,68,68,0.28)' }} onClick={clearResults}>
                <Trash2 size={13} /> Clear Queue
              </button>
            </div>
          </div>

          {visibleResults.length === 0 ? (
            <div style={{ padding: 26, textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.86rem' }}>
              All {results.length} scanned cards have been saved to your CRM! Uncheck <em>Hide cards already saved to CRM</em> to review them, or run a new city scan.
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))',
                gap: 14,
              }}
            >
              {visibleResults.map((place) => {
                const isSaved = savedPlaceIds.has(place.place_id);
                const pitchedInfo = getPitchedInfo ? getPitchedInfo(place) : null;
                const pitchedDate = pitchedInfo?.pitchedAt
                  ? new Date(pitchedInfo.pitchedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
                  : '';
                return (
                  <div
                    key={place.place_id}
                    className="glass-panel"
                    style={{
                      padding: 16,
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: 12,
                      borderColor: pitchedInfo ? 'rgba(16, 185, 129, 0.55)' : undefined,
                      background: pitchedInfo ? 'rgba(16, 185, 129, 0.06)' : undefined,
                    }}
                  >
                    <div>
                      {pitchedInfo && (
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 6,
                            marginBottom: 8,
                            padding: '5px 9px',
                            borderRadius: 8,
                            background: 'rgba(16, 185, 129, 0.16)',
                            border: '1px solid rgba(16, 185, 129, 0.4)',
                            color: '#6ee7b7',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                          }}
                        >
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                            <Check size={13} /> PITCHED via {pitchedInfo.channel}{pitchedDate ? ` · ${pitchedDate}` : ''}
                          </span>
                          {onUnmarkPitched && (
                            <button
                              type="button"
                              onClick={() => onUnmarkPitched(place)}
                              style={{ background: 'transparent', border: 'none', color: '#a7f3d0', fontSize: '0.68rem', cursor: 'pointer', textDecoration: 'underline' }}
                              title="Reset pitched status"
                            >
                              Undo
                            </button>
                          )}
                        </div>
                      )}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                      <div>
                        <h4 style={{ fontSize: '0.98rem', fontWeight: 800, color: '#f8fafc' }}>{place.name}</h4>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                          <span style={{ fontSize: '0.68rem', fontWeight: 700, color: '#93c5fd', background: 'rgba(59,130,246,0.15)', border: '1px solid rgba(59,130,246,0.3)', padding: '1px 7px', borderRadius: 10 }}>
                            📍 {place._city || selectedPreset.city} • {place._country || selectedPreset.country}
                          </span>
                          {place.rating && (
                            <span style={{ fontSize: '0.73rem', color: '#94a3b8' }}>
                              ⭐ <strong style={{ color: '#f8fafc' }}>{place.rating}</strong> ({place.user_rating_count})
                            </span>
                          )}
                        </div>
                      </div>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
                        {(() => {
                          const conv = calculateClosingScore({ ...place, email: place._email, instagram: place._instagram });
                          return (
                            <span style={{ fontSize: '0.66rem', fontWeight: 800, padding: '3px 8px', borderRadius: 7, background: conv.badgeBg, color: conv.color, border: `1px solid ${conv.border}`, whiteSpace: 'nowrap' }}>
                              Score {conv.score}/100 • {conv.label}
                            </span>
                          );
                        })()}
                        <button
                          className="btn-ghost"
                          style={{ padding: 3, color: 'var(--text-muted)' }}
                          onClick={() => dismissCard(place.place_id)}
                          title="Dismiss card from queue"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    </div>

                    <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: 6, display: 'flex', alignItems: 'center', gap: 5 }}>
                      <MapPin size={12} /> {place.address || selectedPreset.city}
                    </div>

                    {/* Mobile vs Fixe Phone Banner (Radar Pulse style) */}
                    {place.phone && (() => {
                      const ph = classifyPhone(place.phone);
                      return (
                        <div
                          style={{
                            marginTop: 8,
                            padding: '5px 9px',
                            borderRadius: 8,
                            background: ph.isMobile ? 'rgba(34, 197, 94, 0.12)' : 'rgba(234, 88, 12, 0.1)',
                            border: ph.isMobile ? '1px solid rgba(34, 197, 94, 0.32)' : '1px solid rgba(234, 88, 12, 0.32)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 6,
                          }}
                        >
                          <span style={{ fontSize: '0.74rem', color: ph.isMobile ? '#4ade80' : '#fdba74', fontWeight: 700 }}>
                            {ph.isMobile ? `📱 Mobile WhatsApp : ${place.phone}` : `☎️ Fixe Boutique : ${place.phone}`}
                          </span>
                          <span style={{ fontSize: '0.61rem', background: ph.isMobile ? '#15803d' : '#7c2d12', color: '#fff', padding: '2px 6px', borderRadius: 4, fontWeight: 800 }}>
                            {ph.label}
                          </span>
                        </div>
                      );
                    })()}

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 8 }}>
                      {(place.suggested_categories || []).slice(0, 3).map((c) => (
                        <span key={c} className="badge badge-sky" style={{ fontSize: '0.67rem' }}>
                          {c}
                        </span>
                      ))}
                      {place.primary_type && <span className="badge badge-muted" style={{ fontSize: '0.67rem' }}>{place.primary_type}</span>}
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, borderTop: '1px solid var(--border-subtle)', paddingTop: 10 }}>
                    {(() => {
                      const pitch = buildQuickPitch(place);
                      const ph = classifyPhone(place.phone);
                      const waHref = buildWhatsAppHref({ phone: ph.digits || place.phone, body: pitch.body });
                      const trackedUrl = getTrackedCatalogueUrl(place.name);
                      const isHunting = enrichingId === place.place_id;
                      const mobile = isMobileDevice();
                      return (
                        <>
                          {/* Email Status / 1-Click Trouver Email Réel */}
                          {place._email ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', fontSize: '0.74rem', color: '#34d399', fontWeight: 700 }}>
                              <span>✉️ {place._email}</span>
                              <span style={{ fontSize: '0.61rem', padding: '2px 6px', borderRadius: 4, background: 'rgba(22,163,74,0.2)', color: '#4ade80', border: '1px solid rgba(22,163,74,0.4)' }}>
                                🟢 RÉEL
                              </span>
                            </div>
                          ) : place.website ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <button
                                type="button"
                                disabled={isHunting}
                                onClick={() => enrichPlaceCard(place)}
                                style={{
                                  background: isHunting ? '#1e293b' : 'linear-gradient(135deg, #0284c7, #0369a1)',
                                  color: '#fff',
                                  border: 'none',
                                  padding: '5px 10px',
                                  borderRadius: 6,
                                  fontSize: '0.71rem',
                                  fontWeight: 700,
                                  cursor: isHunting ? 'not-allowed' : 'pointer',
                                }}
                              >
                                {isHunting ? '🔄 Recherche...' : '🔍 Trouver Email Réel'}
                              </button>
                              {place._enriched && <span style={{ fontSize: '0.67rem', color: '#64748b', fontStyle: 'italic' }}>Aucun email public</span>}
                            </div>
                          ) : null}

                          {/* Primary Row (Radar Pulse style): Red Email Pitch + Green WA + Gold +CRM */}
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              disabled={isHunting}
                              onClick={() => handleSmartEmailPitch(place)}
                              style={{
                                flex: 2,
                                padding: '8px 10px',
                                borderRadius: 8,
                                border: 'none',
                                background: place._email
                                  ? 'linear-gradient(135deg, #ea4335, #c5221f)'
                                  : 'linear-gradient(135deg, #0284c7, #0369a1)',
                                color: '#fff',
                                fontWeight: 800,
                                fontSize: '0.75rem',
                                cursor: 'pointer',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {isHunting ? '⏳ Hunt...' : place._email ? (mobile ? '✉️ Gmail App' : '✉️ Email Pitch (Msg #1)') : '✉️ Find & Email'}
                            </button>

                            <a
                              href={waHref}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => {
                                if (pitchedInfo && !window.confirm(`You already pitched "${place.name}" via ${pitchedInfo.channel}. Send WhatsApp again?`)) {
                                  e.preventDefault();
                                  return;
                                }
                                if (onMarkPitched) onMarkPitched(place, 'WhatsApp');
                              }}
                              style={{
                                flex: 1,
                                textAlign: 'center',
                                padding: '8px 8px',
                                borderRadius: 8,
                                background: ph.isMobile ? 'linear-gradient(135deg, #16a34a, #15803d)' : 'rgba(37,211,102,0.14)',
                                border: ph.isMobile ? 'none' : '1px solid rgba(37,211,102,0.4)',
                                color: ph.isMobile ? '#fff' : '#4ade80',
                                fontWeight: 800,
                                fontSize: '0.75rem',
                                textDecoration: 'none',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              💬 WA
                            </a>

                            <button
                              type="button"
                              disabled={isSaved || savingId === place.place_id}
                              onClick={() => handleSave(place)}
                              style={{
                                padding: '8px 10px',
                                borderRadius: 8,
                                background: isSaved ? 'rgba(16,185,129,0.22)' : 'rgba(245,158,11,0.16)',
                                border: isSaved ? '1px solid #10b981' : '1px solid rgba(245,158,11,0.45)',
                                color: isSaved ? '#34d399' : '#fbbf24',
                                fontWeight: 800,
                                fontSize: '0.75rem',
                                cursor: isSaved ? 'default' : 'pointer',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {isSaved ? '✅ CRM' : '+ CRM'}
                            </button>
                          </div>

                          {/* Deliverables Strip: Lookbook Client + Copy ?ref= Link + Copy Msg + Web/Maps */}
                          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                            <a
                              href={trackedUrl}
                              target="_blank"
                              rel="noreferrer"
                              style={{ flex: 1, textAlign: 'center', padding: '5px 7px', borderRadius: 7, background: '#1e293b', border: '1px solid #334155', color: '#f8fafc', fontSize: '0.69rem', fontWeight: 700, textDecoration: 'none' }}
                            >
                              🌐 Catalogue Client
                            </a>
                            <button
                              type="button"
                              onClick={() => navigator.clipboard?.writeText(trackedUrl)}
                              style={{ flex: 1, padding: '5px 7px', borderRadius: 7, background: 'rgba(124,58,237,0.15)', border: '1px solid rgba(124,58,237,0.4)', color: '#d8b4fe', fontSize: '0.69rem', fontWeight: 700, cursor: 'pointer' }}
                            >
                              🔗 Lien Client
                            </button>
                            <button
                              type="button"
                              onClick={() => navigator.clipboard?.writeText(pitch.body)}
                              style={{ padding: '5px 7px', borderRadius: 7, background: '#1e293b', border: '1px solid #334155', color: '#cbd5e1', fontSize: '0.69rem', fontWeight: 700, cursor: 'pointer' }}
                            >
                              📋 Msg
                            </button>
                            {place.website && (
                              <a href={place.website} target="_blank" rel="noreferrer" className="btn-ghost" style={{ padding: '4px 7px', fontSize: '0.69rem', textDecoration: 'none' }}>
                                Web ↗
                              </a>
                            )}
                            {place.google_maps_uri && (
                              <a href={place.google_maps_uri} target="_blank" rel="noreferrer" className="btn-ghost" style={{ padding: '4px 7px', fontSize: '0.69rem', textDecoration: 'none' }}>
                                Maps ↗
                              </a>
                            )}
                          </div>
                        </>
                      );
                    })()}
                  </div>
                </div>
              );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
