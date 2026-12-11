import React, { useState, useEffect, useMemo } from 'react';
import {
  Radar, Users, Package, Compass, Settings, Sparkles, CheckCircle2, WifiOff
} from 'lucide-react';
import SEED_PROSPECTS from './data/seed_prospects.json';
import SEED_CATALOGUE from './data/catalogue.json';
import RadarAnalytics from './components/RadarAnalytics.jsx';
import ProspectsCRM from './components/ProspectsCRM.jsx';
import LivePlacesScanner from './components/LivePlacesScanner.jsx';
import CatalogueStudio from './components/CatalogueStudio.jsx';
import OutreachModal from './components/OutreachModal.jsx';
import SettingsModal from './components/SettingsModal.jsx';

const API_BASE =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? ''
    : '';

export default function App() {
  const [activeTab, setActiveTab] = useState('radar');
  const [prospects, setProspects] = useState(SEED_PROSPECTS);
  const [catalogue, setCatalogue] = useState(SEED_CATALOGUE);
  const [backendOnline, setBackendOnline] = useState(false);
  const [googlePlacesConfigured, setGooglePlacesConfigured] = useState(false);
  const [artisanProfile, setArtisanProfile] = useState({
    brand: 'The Marrakech Collective',
    legal_name: 'AUTO-ENTREPRENEUR : HASSAN TIGUIDDA',
    address: 'Les portes de Marrakech Zone 16 imm 118 app 03, Marrakech',
    city: 'Marrakech, Morocco',
    ice: '1161674000043',
    tax_note: 'Montant en dirhams exonéré de la TVA (Art 91 - II - 1° du Code Général des Impôts)',
    whatsapp: '+212 632 155 430',
    email: 'tiguidda76@gmail.com',
    instagram: '',
    rib: '',
    swift: '',
  });

  // Cross-tab filters & shared Lookbook selection
  const [countryFilter, setCountryFilter] = useState('All');
  const [selectedCatalogueCategory, setSelectedCatalogueCategory] = useState('All');
  const [selectedCatalogueIds, setSelectedCatalogueIds] = useState(() => new Set());
  const [outreachProspect, setOutreachProspect] = useState(null);
  const [showSettings, setShowSettings] = useState(false);

  const loadBackendData = async () => {
    try {
      const healthResp = await fetch(`${API_BASE}/api/health`);
      if (!healthResp.ok) throw new Error('offline');
      const health = await healthResp.json();
      setBackendOnline(true);
      setGooglePlacesConfigured(Boolean(health.google_places_configured));
      if (health.artisan_profile) setArtisanProfile(health.artisan_profile);

      const [pResp, cResp] = await Promise.all([
        fetch(`${API_BASE}/api/prospects`),
        fetch(`${API_BASE}/api/catalogue`),
      ]);
      if (pResp.ok) {
        const pData = await pResp.json();
        if (Array.isArray(pData.items)) setProspects(pData.items);
      }
      if (cResp.ok) {
        const cData = await cResp.json();
        if (Array.isArray(cData.items) && cData.items.length > 0) setCatalogue(cData.items);
      }
    } catch {
      setBackendOnline(false);
    }
  };

  useEffect(() => {
    loadBackendData();
  }, []);

  const savedPlaceIds = useMemo(
    () => new Set(prospects.map((p) => p.place_id).filter(Boolean)),
    [prospects]
  );

  const selectedCatalogueItems = useMemo(
    () => catalogue.filter((c) => selectedCatalogueIds.has(c.id)),
    [catalogue, selectedCatalogueIds]
  );

  const handleAddProspect = async (leadPayload) => {
    if (backendOnline) {
      const resp = await fetch(`${API_BASE}/api/prospects`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(leadPayload),
      });
      if (resp.ok) {
        await loadBackendData();
        return;
      }
    }
    const localLead = {
      ...leadPayload,
      id: `local-${Date.now()}`,
      stage: leadPayload.stage || 'New',
    };
    setProspects((prev) => [localLead, ...prev]);
  };

  const handleUpdateStage = async (leadId, stage) => {
    setProspects((prev) => prev.map((p) => (p.id === leadId ? { ...p, stage } : p)));
    if (backendOnline) {
      await fetch(`${API_BASE}/api/prospects/${leadId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stage, last_contacted_at: new Date().toISOString() }),
      });
    }
  };

  const handleDeleteProspect = async (leadId) => {
    setProspects((prev) => prev.filter((p) => p.id !== leadId));
    if (backendOnline) {
      await fetch(`${API_BASE}/api/prospects/${leadId}`, { method: 'DELETE' });
    }
  };

  const handleUpdateCatalogueItem = async (cardId, updates) => {
    setCatalogue((prev) =>
      prev.map((c) =>
        c.id === cardId
          ? {
              ...c,
              ...updates,
              price_display: updates.min_price_eur ? `From ${updates.min_price_eur} €` : c.price_display,
            }
          : c
      )
    );
    if (backendOnline) {
      await fetch(`${API_BASE}/api/catalogue/${cardId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
    }
  };

  const toggleSelectCatalogue = (id) => {
    setSelectedCatalogueIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectManyCatalogue = (ids) => {
    setSelectedCatalogueIds((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => next.add(id));
      return next;
    });
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Top Executive Navigation Bar */}
      <header
        className="no-print"
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 60,
          background: 'rgba(7, 10, 18, 0.88)',
          backdropFilter: 'blur(16px)',
          borderBottom: '1px solid var(--border-glass)',
          padding: '12px 24px',
        }}
      >
        <div
          style={{
            maxWidth: 1440,
            margin: '0 auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            flexWrap: 'wrap',
          }}
        >
          {/* Brand Identity */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                background: 'linear-gradient(135deg, #e6a15c 0%, #b46927 100%)',
                color: '#070a12',
                display: 'grid',
                placeItems: 'center',
                boxShadow: '0 4px 16px rgba(230,161,92,0.38)',
              }}
            >
              <Radar size={22} strokeWidth={2.4} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontWeight: 800, fontSize: '1.05rem', letterSpacing: '0.02em' }}>
                  ATLAS CRAFT RADAR
                </span>
                <span className="badge badge-gold" style={{ fontSize: '0.66rem' }}>
                  MARRAKECH · NO MOQ
                </span>
              </div>
              <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                The Marrakech Collective · European Wholesale & Boutique Intelligence
              </div>
            </div>
          </div>

          {/* Primary Navigation Tabs */}
          <nav style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button
              className={`nav-tab ${activeTab === 'radar' ? 'active' : ''}`}
              onClick={() => setActiveTab('radar')}
            >
              <Compass size={16} /> Radar Overview
            </button>
            <button
              className={`nav-tab ${activeTab === 'prospects' ? 'active' : ''}`}
              onClick={() => setActiveTab('prospects')}
            >
              <Users size={16} /> EU Prospects ({prospects.length})
            </button>
            <button
              className={`nav-tab ${activeTab === 'scanner' ? 'active' : ''}`}
              onClick={() => setActiveTab('scanner')}
            >
              <Radar size={16} /> Live Places Scanner
            </button>
            <button
              className={`nav-tab ${activeTab === 'catalogue' ? 'active' : ''}`}
              onClick={() => setActiveTab('catalogue')}
            >
              <Package size={16} /> Craft Catalogue ({catalogue.length})
            </button>
          </nav>

          {/* Right Status & Settings */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {selectedCatalogueIds.size > 0 && (
              <button
                className="badge badge-gold"
                style={{ cursor: 'pointer', padding: '6px 11px' }}
                onClick={() => setActiveTab('catalogue')}
              >
                <Sparkles size={13} /> Lookbook: {selectedCatalogueIds.size}
              </button>
            )}
            <span className={`badge ${backendOnline ? 'badge-emerald' : 'badge-muted'}`}>
              {backendOnline ? <CheckCircle2 size={12} /> : <WifiOff size={12} />}
              {backendOnline ? 'API Live' : 'Static Mode'}
            </span>
            <button className="btn-secondary" style={{ padding: '7px 12px' }} onClick={() => setShowSettings(true)}>
              <Settings size={15} /> Settings
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main style={{ maxWidth: 1440, width: '100%', margin: '0 auto', padding: '22px 24px 48px', flex: 1 }}>
        {activeTab === 'radar' && (
          <RadarAnalytics
            prospects={prospects}
            catalogue={catalogue}
            onSelectCountry={(c) => setCountryFilter(c)}
            onSelectCategory={(cat) => setSelectedCatalogueCategory(cat)}
            onNavigate={(tab) => setActiveTab(tab)}
          />
        )}

        {activeTab === 'prospects' && (
          <ProspectsCRM
            prospects={prospects}
            catalogue={catalogue}
            countryFilter={countryFilter}
            onCountryFilterChange={setCountryFilter}
            onAddProspect={handleAddProspect}
            onUpdateStage={handleUpdateStage}
            onDeleteProspect={handleDeleteProspect}
            onOpenOutreach={(lead) => setOutreachProspect(lead)}
            onOpenMatchedCatalogue={(cat) => {
              setSelectedCatalogueCategory(cat);
              setActiveTab('catalogue');
            }}
            apiBase={API_BASE}
            onRefresh={loadBackendData}
          />
        )}

        {activeTab === 'scanner' && (
          <LivePlacesScanner
            apiBase={API_BASE}
            googlePlacesConfigured={googlePlacesConfigured}
            onOpenSettings={() => setShowSettings(true)}
            onSaveProspect={handleAddProspect}
            savedPlaceIds={savedPlaceIds}
          />
        )}

        {activeTab === 'catalogue' && (
          <CatalogueStudio
            catalogue={catalogue}
            selectedCategory={selectedCatalogueCategory}
            onSelectCategory={setSelectedCatalogueCategory}
            selectedIds={selectedCatalogueIds}
            onToggleSelect={toggleSelectCatalogue}
            onSelectMany={selectManyCatalogue}
            onClearSelection={() => setSelectedCatalogueIds(new Set())}
            onUpdateItem={handleUpdateCatalogueItem}
            artisanProfile={artisanProfile}
          />
        )}
      </main>

      {/* Modals */}
      {outreachProspect && (
        <OutreachModal
          prospect={outreachProspect}
          selectedCatalogueItems={selectedCatalogueItems}
          apiBase={API_BASE}
          artisanProfile={artisanProfile}
          onClose={() => setOutreachProspect(null)}
          onMarkStage={handleUpdateStage}
        />
      )}

      {showSettings && (
        <SettingsModal
          apiBase={API_BASE}
          artisanProfile={artisanProfile}
          googlePlacesConfigured={googlePlacesConfigured}
          onClose={() => setShowSettings(false)}
          onSaved={loadBackendData}
        />
      )}
    </div>
  );
}
