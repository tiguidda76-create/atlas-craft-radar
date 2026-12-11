import React, { useState } from 'react';
import {
  Radar, Search, MapPin, Star, Globe, Phone, PlusCircle, Check,
  AlertTriangle, KeyRound, ExternalLink, RefreshCw, Sparkles
} from 'lucide-react';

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

const buildPresetQuery = (preset, niche) => {
  const base = niche.templates[preset.lang] || niche.templates.en;
  return `${base} ${preset.city}`;
};

export default function LivePlacesScanner({
  apiBase,
  googlePlacesConfigured,
  onOpenSettings,
  onSaveProspect,
  savedPlaceIds,
}) {
  const [selectedPreset, setSelectedPreset] = useState(EU_CITY_PRESETS[0]);
  const [selectedNiche, setSelectedNiche] = useState(CRAFT_NICHES[0]);
  const [query, setQuery] = useState(buildPresetQuery(EU_CITY_PRESETS[0], CRAFT_NICHES[0]));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [results, setResults] = useState([]);
  const [nextPageToken, setNextPageToken] = useState(null);
  const [savingId, setSavingId] = useState(null);
  const [lastQueryKey, setLastQueryKey] = useState('');

  const runSearch = async (pageToken = null, customPreset = null) => {
    const preset = customPreset || selectedPreset;
    const q = (customPreset ? customPreset.query : query).trim();
    if (!q) return;

    const dedupeKey = `${q}::${preset.code}::${pageToken || 'p1'}`;
    if (loading) return;
    if (error && lastQueryKey === dedupeKey && !pageToken) {
      // Allow explicit user retry after resetting error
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
          country_code: preset.code,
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
        setError(
          typeof detail === 'object'
            ? detail.message || JSON.stringify(detail)
            : detail || `HTTP ${resp.status}`
        );
        return;
      }

      if (pageToken) {
        setResults((prev) => [...prev, ...(data.places || [])]);
      } else {
        setResults(data.places || []);
      }
      setNextPageToken(data.next_page_token || null);
    } catch (err) {
      setError(`Backend unreachable (${err.message}). Make sure the Atlas Craft Radar Python backend is running on port 8095.`);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (place) => {
    setSavingId(place.place_id);
    try {
      await onSaveProspect({
        name: place.name,
        country: selectedPreset.country,
        city: selectedPreset.city,
        client_type: (place.primary_type || '').toLowerCase().includes('wholesale')
          ? 'Wholesaler / B2B'
          : 'Physical Boutique',
        website: place.website || '',
        phone: place.phone || '',
        place_id: place.place_id,
        google_maps_uri: place.google_maps_uri || '',
        categories: place.suggested_categories || ['Home Decor & Objects'],
        focus_notes: `Discovered via Live Places Radar (${place.primary_type || 'Boutique'}) · ${place.address || ''}`,
        fit_score: place.fit_score || 85,
        language: selectedPreset.lang || 'en',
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
            {CRAFT_NICHES.map((n) => {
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
                    background: active ? 'rgba(56,189,248,0.16)' : 'rgba(255,255,255,0.03)',
                    color: active ? '#7dd3fc' : 'var(--text-secondary)',
                    fontSize: '0.79rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {n.label}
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
            {EU_CITY_PRESETS.map((p) => {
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
                    background: active ? 'rgba(230,161,92,0.18)' : 'rgba(255,255,255,0.03)',
                    color: active ? 'var(--gold-light)' : 'var(--text-secondary)',
                    fontSize: '0.79rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {p.city} <span style={{ opacity: 0.65 }}>({p.code})</span>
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
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g., Moroccan rugs & ceramics boutique Paris, boho concept store Berlin..."
              style={{ width: '100%', paddingLeft: 38 }}
            />
          </div>
          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? <RefreshCw size={15} className="spin" /> : <Radar size={15} />}
            {loading ? 'Scanning Live...' : 'Run Live Places Scan'}
          </button>
        </form>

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
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700 }}>
                Live Discovery Results ({results.length} found in {selectedPreset.city})
              </h3>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Results are fetched live on demand. Click <strong>Save to CRM</strong> to track a prospect and generate a custom craft pitch.
              </p>
            </div>
            {nextPageToken && (
              <button className="btn-secondary" disabled={loading} onClick={() => runSearch(nextPageToken)}>
                {loading ? <RefreshCw size={14} className="spin" /> : <Sparkles size={14} />}
                Load More Results
              </button>
            )}
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))',
              gap: 14,
            }}
          >
            {results.map((place) => {
              const isSaved = savedPlaceIds.has(place.place_id);
              return (
                <div
                  key={place.place_id}
                  className="glass-panel"
                  style={{ padding: 16, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                      <h4 style={{ fontSize: '0.96rem', fontWeight: 700 }}>{place.name}</h4>
                      <span className="badge badge-gold">Fit {place.fit_score}</span>
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 4, display: 'flex', alignItems: 'center', gap: 5 }}>
                      <MapPin size={13} /> {place.address || selectedPreset.city}
                    </div>

                    <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 8, flexWrap: 'wrap', fontSize: '0.78rem' }}>
                      {place.rating && (
                        <span className="badge badge-emerald">
                          <Star size={11} fill="currentColor" /> {place.rating} ({place.user_rating_count})
                        </span>
                      )}
                      {place.primary_type && <span className="badge badge-muted">{place.primary_type}</span>}
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 10 }}>
                      {(place.suggested_categories || []).slice(0, 3).map((c) => (
                        <span key={c} className="badge badge-sky" style={{ fontSize: '0.69rem' }}>
                          {c}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, borderTop: '1px solid var(--border-subtle)', paddingTop: 10 }}>
                    <div style={{ display: 'flex', gap: 8 }}>
                      {place.website && (
                        <a href={place.website} target="_blank" rel="noreferrer" className="btn-ghost" style={{ padding: '5px 8px', textDecoration: 'none' }} title="Website">
                          <Globe size={14} /> Web
                        </a>
                      )}
                      {place.google_maps_uri && (
                        <a href={place.google_maps_uri} target="_blank" rel="noreferrer" className="btn-ghost" style={{ padding: '5px 8px', textDecoration: 'none' }} title="Open in Google Maps">
                          <MapPin size={14} /> Maps
                        </a>
                      )}
                      {place.phone && (
                        <span className="btn-ghost" style={{ padding: '5px 8px', cursor: 'default' }} title={place.phone}>
                          <Phone size={13} />
                        </span>
                      )}
                    </div>

                    <button
                      className={isSaved ? 'btn-secondary' : 'btn-primary'}
                      style={{ padding: '6px 12px', fontSize: '0.78rem' }}
                      disabled={isSaved || savingId === place.place_id}
                      onClick={() => handleSave(place)}
                    >
                      {isSaved ? (
                        <>
                          <Check size={14} /> Saved
                        </>
                      ) : (
                        <>
                          <PlusCircle size={14} /> Save to CRM
                        </>
                      )}
                    </button>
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
