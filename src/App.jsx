import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Radar, Users, Package, Compass, Settings, Sparkles, CheckCircle2, WifiOff,
  Bot, FileText, Activity, BookOpen, Sun, Moon, MessageSquare, Copy, Check,
  ExternalLink, Edit3, Eye, Cloud, Menu, X, BellRing, Cpu
} from 'lucide-react';
import SEED_PROSPECTS from './data/seed_prospects.json';
import SEED_CATALOGUE from './data/catalogue.json';
import RadarAnalytics from './components/RadarAnalytics.jsx';
import ProspectsCRM from './components/ProspectsCRM.jsx';
import LivePlacesScanner from './components/LivePlacesScanner.jsx';
import CatalogueStudio from './components/CatalogueStudio.jsx';
import CatalogueManager from './components/CatalogueManager.jsx';
import CatalogueVisitors from './components/CatalogueVisitors.jsx';
import SwarmOrchestrator from './components/SwarmOrchestrator.jsx';
import AiTeamHub from './components/AiTeamHub.jsx';
import BillingStudio from './components/BillingStudio.jsx';
import OperationsGuide from './components/OperationsGuide.jsx';
import OutreachModal from './components/OutreachModal.jsx';
import SettingsModal from './components/SettingsModal.jsx';
import CopilotDrawer from './components/CopilotDrawer.jsx';

const API_BASE = '';

export default function App() {
  const [activeTab, setActiveTab] = useState('radar');
  const [theme, setTheme] = useState('dark');
  const [prospects, setProspects] = useState(() => {
    try {
      const saved = localStorage.getItem('atlas_craft_prospects_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return SEED_PROSPECTS;
  });
  const [catalogue, setCatalogue] = useState(() => {
    try {
      const saved = localStorage.getItem('atlas_craft_catalogue_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return SEED_CATALOGUE;
  });
  const [backendOnline, setBackendOnline] = useState(false);
  const [googlePlacesConfigured, setGooglePlacesConfigured] = useState(false);
  const [copiedWa, setCopiedWa] = useState(false);
  const [artisanProfile, setArtisanProfile] = useState(() => {
    const defaults = {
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
    };
    try {
      const saved = localStorage.getItem('atlas_artisan_profile_v1');
      if (saved) return { ...defaults, ...JSON.parse(saved) };
    } catch {}
    return defaults;
  });

  const handleUpdateArtisanProfile = (patch) => {
    setArtisanProfile((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem('atlas_artisan_profile_v1', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const [countryFilter, setCountryFilter] = useState('All');
  const [selectedCatalogueCategory, setSelectedCatalogueCategory] = useState('All');
  const [selectedCatalogueIds, setSelectedCatalogueIds] = useState(() => new Set());
  const [pitchedMap, setPitchedMap] = useState(() => {
    try {
      const saved = localStorage.getItem('atlas_pitched_places_v1');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {};
  });

  useEffect(() => {
    try {
      localStorage.setItem('atlas_pitched_places_v1', JSON.stringify(pitchedMap));
    } catch {}
  }, [pitchedMap]);

  const markAsPitched = (target, channel = 'Email') => {
    if (!target) return;
    const entry = {
      channel,
      pitchedAt: new Date().toISOString(),
      name: target.name || '',
    };
    const keys = [];
    if (target.place_id) keys.push(target.place_id);
    if (target.id) keys.push(target.id);
    if (target.name) keys.push(`name:${String(target.name).trim().toLowerCase()}`);

    setPitchedMap((prev) => {
      const next = { ...prev };
      keys.forEach((k) => {
        next[k] = entry;
      });
      return next;
    });
  };

  const unmarkPitched = (target) => {
    if (!target) return;
    const keysToRemove = [];
    if (target.place_id) keysToRemove.push(target.place_id);
    if (target.id) keysToRemove.push(target.id);
    if (target.name) keysToRemove.push(`name:${String(target.name).trim().toLowerCase()}`);
    removedPitchedRef.current = [...removedPitchedRef.current, ...keysToRemove];
    setPitchedMap((prev) => {
      const next = { ...prev };
      keysToRemove.forEach((k) => delete next[k]);
      return next;
    });
  };

  const getPitchedInfo = (target) => {
    if (!target) return null;
    return (
      (target.place_id && pitchedMap[target.place_id]) ||
      (target.id && pitchedMap[target.id]) ||
      (target.name && pitchedMap[`name:${String(target.name).trim().toLowerCase()}`]) ||
      null
    );
  };

  const [outreachProspect, setOutreachProspect] = useState(null);
  const [swarmQueue, setSwarmQueue] = useState([]);
  const [swarmIndex, setSwarmIndex] = useState(0);
  const [showSettings, setShowSettings] = useState(false);
  const [showCopilot, setShowCopilot] = useState(false);
  const [externalScanTrigger, setExternalScanTrigger] = useState(null);
  const [visitorData, setVisitorData] = useState(null);
  const [visitorCount, setVisitorCount] = useState(0);
  const [syncStatus, setSyncStatus] = useState('idle'); // 'idle' | 'syncing' | 'synced' | 'offline'
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [draftInvoicePrefill, setDraftInvoicePrefill] = useState(null);
  const [invoices, setInvoices] = useState(() => {
    try {
      const saved = localStorage.getItem('atlas_craft_invoices_v1');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });
  const [scannerState, setScannerState] = useState(() => {
    try {
      const saved =
        localStorage.getItem('atlas_live_scan_cloud_v1') ||
        sessionStorage.getItem('atlas_live_scan_session_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.results)) return parsed;
      }
    } catch {}
    return { results: [], nextPageToken: null, lastQuery: '' };
  });
  const [swarmMission, setSwarmMission] = useState(() => {
    try {
      const saved =
        localStorage.getItem('atlas_swarm_pulse_v2_mission') ||
        sessionStorage.getItem('atlas_swarm_pulse_v2_mission');
      if (saved) return JSON.parse(saved);
    } catch {}
    return null;
  });
  const [swarmHistory, setSwarmHistory] = useState(() => {
    try {
      const saved = localStorage.getItem('atlas_swarm_pulse_v2_history');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });
  const cloudReadyRef = useRef(false);
  const removedPitchedRef = useRef([]);

  const loadVisitorCount = async () => {
    try {
      const r = await fetch(`${API_BASE}/api/visitors`);
      if (r.ok) {
        const j = await r.json();
        setVisitorData(j);
        setVisitorCount(j?.summary?.total_events || 0);
      }
    } catch {}
  };

  const loadCloudSync = async () => {
    try {
      setSyncStatus('syncing');
      const r = await fetch(`${API_BASE}/api/sync`);
      if (!r.ok) {
        setSyncStatus('offline');
        cloudReadyRef.current = true;
        return;
      }
      const j = await r.json();
      if (!j.configured) {
        setSyncStatus('offline');
        cloudReadyRef.current = true;
        return;
      }
      const st = j.state;
      if (st) {
        if (st.pitchedMap && typeof st.pitchedMap === 'object') {
          setPitchedMap((prev) => ({ ...st.pitchedMap, ...prev }));
        }
        if (Array.isArray(st.prospects) && st.prospects.length > 0) {
          setProspects((prev) => {
            const byKey = new Map();
            [...st.prospects, ...prev].forEach((p) => {
              const k = p.place_id || p.id || String(p.name || '').toLowerCase();
              if (!byKey.has(k)) byKey.set(k, p);
              else {
                const cur = byKey.get(k);
                byKey.set(k, {
                  ...cur,
                  ...p,
                  email: p.email || cur.email || '',
                  phone: p.phone || cur.phone || '',
                  instagram: p.instagram || cur.instagram || '',
                });
              }
            });
            return Array.from(byKey.values());
          });
        }
        if (Array.isArray(st.invoices) && st.invoices.length > 0) {
          setInvoices((prev) => {
            const map = new Map();
            [...st.invoices, ...prev].forEach((inv) => {
              map.set(inv.id || inv.invoice_number, inv);
            });
            return Array.from(map.values());
          });
        }
        if (st.scannerState && Array.isArray(st.scannerState.results)) {
          setScannerState((prev) => {
            const cloudTs = st.scannerState.updatedAt ? new Date(st.scannerState.updatedAt).getTime() : 0;
            const localTs = prev?.updatedAt ? new Date(prev.updatedAt).getTime() : 0;
            if (!prev?.results?.length || cloudTs >= localTs) return st.scannerState;
            return prev;
          });
        }
        if (st.swarmMission && Array.isArray(st.swarmMission.leads)) {
          setSwarmMission((prev) => {
            const cloudTs = st.swarmMission.createdAt ? new Date(st.swarmMission.createdAt).getTime() : 0;
            const localTs = prev?.createdAt ? new Date(prev.createdAt).getTime() : 0;
            if (!prev?.leads?.length || cloudTs >= localTs) return st.swarmMission;
            return prev;
          });
        }
        if (Array.isArray(st.swarmHistory) && st.swarmHistory.length > 0) {
          setSwarmHistory((prev) => {
            const map = new Map();
            [...st.swarmHistory, ...prev].forEach((m) => {
              if (m?.missionId) map.set(m.missionId, m);
            });
            return Array.from(map.values())
              .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
              .slice(0, 8);
          });
        }
      }
      setSyncStatus('synced');
      cloudReadyRef.current = true;
    } catch {
      setSyncStatus('offline');
      cloudReadyRef.current = true;
    }
  };

  useEffect(() => {
    loadVisitorCount();
    loadCloudSync();
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('atlas_craft_invoices_v1', JSON.stringify(invoices));
    } catch {}
  }, [invoices]);

  useEffect(() => {
    try {
      localStorage.setItem('atlas_live_scan_cloud_v1', JSON.stringify(scannerState));
    } catch {}
  }, [scannerState]);

  useEffect(() => {
    try {
      if (swarmMission) localStorage.setItem('atlas_swarm_pulse_v2_mission', JSON.stringify(swarmMission));
      else localStorage.removeItem('atlas_swarm_pulse_v2_mission');
    } catch {}
  }, [swarmMission]);

  useEffect(() => {
    try {
      localStorage.setItem('atlas_swarm_pulse_v2_history', JSON.stringify(swarmHistory.slice(0, 8)));
    } catch {}
  }, [swarmHistory]);

  // Auto-sync CRM prospects, Pitched log, Invoices, Scout Results & Swarm Mission to Vercel Blob so Laptop & Mobile stay 100% synced!
  useEffect(() => {
    if (!cloudReadyRef.current) return;
    const timer = setTimeout(async () => {
      try {
        setSyncStatus('syncing');
        const r = await fetch(`${API_BASE}/api/sync`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prospects,
            pitchedMap,
            invoices,
            scannerState,
            swarmMission,
            swarmHistory: swarmHistory.slice(0, 8),
            removedPitchedKeys: removedPitchedRef.current,
          }),
        });
        removedPitchedRef.current = [];
        if (r.ok) {
          const j = await r.json();
          setSyncStatus(j.synced ? 'synced' : 'offline');
        } else {
          setSyncStatus('offline');
        }
      } catch {
        setSyncStatus('offline');
      }
    }, 1100);
    return () => clearTimeout(timer);
  }, [prospects, pitchedMap, invoices, scannerState, swarmMission, swarmHistory]);

  const loadBackendData = async () => {
    try {
      const healthResp = await fetch(`${API_BASE}/api/health`);
      if (!healthResp.ok) throw new Error('offline');
      const health = await healthResp.json();
      const isLocalFastApi = Boolean(health.service && !health.service.includes('Vercel'));
      setBackendOnline(isLocalFastApi);
      setGooglePlacesConfigured(Boolean(health.google_places_configured));
      if (health.artisan_profile) setArtisanProfile(health.artisan_profile);

      if (isLocalFastApi) {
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
      }
    } catch {
      setBackendOnline(false);
    }
  };

  useEffect(() => {
    try {
      localStorage.setItem('atlas_craft_prospects_v1', JSON.stringify(prospects));
    } catch {}
  }, [prospects]);

  useEffect(() => {
    try {
      localStorage.setItem('atlas_craft_catalogue_v1', JSON.stringify(catalogue));
    } catch {}
  }, [catalogue]);

  useEffect(() => {
    loadBackendData();
  }, []);

  const savedPlaceIds = useMemo(
    () => new Set(prospects.map((p) => p.place_id).filter(Boolean)),
    [prospects]
  );

  const savedProspectNames = useMemo(
    () => new Set(prospects.map((p) => String(p.name || '').trim().toLowerCase()).filter(Boolean)),
    [prospects]
  );

  const isKnownInCrm = (target) => {
    if (!target) return false;
    if (target.place_id && savedPlaceIds.has(target.place_id)) return true;
    const norm = String(target.name || '').trim().toLowerCase();
    return Boolean(norm && savedProspectNames.has(norm));
  };

  const handleBatchSendToCrm = async (leadsList = [], channelFallback = 'Batch Pitched') => {
    if (!Array.isArray(leadsList) || leadsList.length === 0) return 0;
    const nowIso = new Date().toISOString();

    // 1. Mark all in pitchedMap so future scouts NEVER show them again
    setPitchedMap((prev) => {
      const next = { ...prev };
      leadsList.forEach((lead) => {
        const existing = getPitchedInfo(lead);
        const entry = existing || {
          channel: channelFallback,
          pitchedAt: nowIso,
          name: lead.name || '',
        };
        if (lead.place_id) next[lead.place_id] = entry;
        if (lead.id) next[lead.id] = entry;
        if (lead.name) next[`name:${String(lead.name).trim().toLowerCase()}`] = entry;
      });
      return next;
    });

    // 2. Add new leads to CRM (or upgrade existing CRM leads to stage 'Contacted')
    let addedOrUpdated = 0;
    setProspects((prev) => {
      const byPlaceId = new Map();
      const byName = new Map();
      const nextList = prev.map((p) => ({ ...p }));
      nextList.forEach((p, i) => {
        if (p.place_id) byPlaceId.set(p.place_id, i);
        if (p.name) byName.set(String(p.name).trim().toLowerCase(), i);
      });

      const toPrepend = [];
      leadsList.forEach((lead, idx) => {
        const normName = String(lead.name || '').trim().toLowerCase();
        const existingIdx =
          (lead.place_id && byPlaceId.has(lead.place_id) ? byPlaceId.get(lead.place_id) : undefined) ??
          (normName && byName.has(normName) ? byName.get(normName) : undefined);

        if (existingIdx !== undefined) {
          const cur = nextList[existingIdx];
          nextList[existingIdx] = {
            ...cur,
            email: cur.email || lead.email || lead._email || '',
            phone: cur.phone || lead.phone || '',
            instagram: cur.instagram || lead.instagram || lead._instagram || '',
            stage: cur.stage === 'New' ? 'Contacted' : cur.stage,
            last_contacted_at: nowIso,
          };
          addedOrUpdated++;
        } else {
          toPrepend.push({
            id: `crm-${Date.now()}-${idx}`,
            name: lead.name,
            country: lead.country || lead._country || 'Europe',
            city: lead.city || lead._city || '',
            client_type: lead.client_type || 'Boutique Indépendante',
            website: lead.website || '',
            email: lead.email || lead._email || '',
            instagram: lead.instagram || lead._instagram || '',
            phone: lead.phone || '',
            place_id: lead.place_id || '',
            google_maps_uri: lead.google_maps_uri || '',
            categories: lead.categories || lead.suggested_categories || ['Home Decor & Objects'],
            focus_notes: lead.opportunityReason || lead.focus_notes || lead.address || 'Pitched via Scout/Swarm',
            fit_score: lead.closingScore?.score || lead.fit_score || 88,
            language: lead.language || lead._lang || 'en',
            stage: 'Contacted',
            last_contacted_at: nowIso,
            source: lead.source || 'Scout / Swarm (Pitched)',
          });
          addedOrUpdated++;
        }
      });
      return [...toPrepend, ...nextList];
    });

    if (backendOnline) {
      for (const lead of leadsList) {
        if (isKnownInCrm(lead)) continue;
        try {
          await fetch(`${API_BASE}/api/prospects`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: lead.name,
              country: lead.country || lead._country || 'Europe',
              city: lead.city || lead._city || '',
              client_type: lead.client_type || 'Boutique Indépendante',
              website: lead.website || '',
              email: lead.email || lead._email || '',
              instagram: lead.instagram || lead._instagram || '',
              phone: lead.phone || '',
              place_id: lead.place_id || '',
              google_maps_uri: lead.google_maps_uri || '',
              categories: lead.categories || lead.suggested_categories || ['Home Decor & Objects'],
              focus_notes: lead.opportunityReason || lead.focus_notes || lead.address || 'Pitched via Scout/Swarm',
              fit_score: lead.closingScore?.score || lead.fit_score || 88,
              language: lead.language || lead._lang || 'en',
              stage: 'Contacted',
              source: lead.source || 'Scout / Swarm (Pitched)',
            }),
          });
        } catch {}
      }
    }
    return addedOrUpdated;
  };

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

  const handleBatchImportProspects = (newLeads) => {
    if (!Array.isArray(newLeads) || newLeads.length === 0) return { added: 0, skipped: 0 };
    const existingKeys = new Set();
    prospects.forEach((p) => {
      if (p.email) existingKeys.add(String(p.email).trim().toLowerCase());
      if (p.name) existingKeys.add(`name:${String(p.name).trim().toLowerCase()}`);
    });
    const toAdd = [];
    let skipped = 0;
    newLeads.forEach((lead, idx) => {
      const emailKey = lead.email ? String(lead.email).trim().toLowerCase() : '';
      const nameKey = lead.name ? `name:${String(lead.name).trim().toLowerCase()}` : '';
      if ((emailKey && existingKeys.has(emailKey)) || (nameKey && existingKeys.has(nameKey))) {
        skipped++;
        return;
      }
      if (emailKey) existingKeys.add(emailKey);
      if (nameKey) existingKeys.add(nameKey);
      toAdd.push({
        id: `csv-${Date.now()}-${idx}`,
        stage: lead.stage || 'New',
        fit_score: lead.fit_score || 80,
        categories: lead.categories?.length ? lead.categories : ['Home Decor & Objects'],
        client_type: lead.client_type || 'Concept Store',
        source: 'CSV Import',
        ...lead,
      });
    });
    if (toAdd.length > 0) {
      setProspects((prev) => [...toAdd, ...prev]);
    }
    return { added: toAdd.length, skipped };
  };

  const handleUpdateProspect = async (leadId, patch) => {
    setProspects((prev) => prev.map((p) => (p.id === leadId ? { ...p, ...patch } : p)));
    if (backendOnline) {
      await fetch(`${API_BASE}/api/prospects/${leadId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
    }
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

  const formatPriceDisplay = (minP, maxP) => {
    if (minP != null && maxP != null && maxP > minP) return `${minP} € – ${maxP} €`;
    if (minP != null) return `From ${minP} €`;
    return 'On Request (Made to Order)';
  };

  const handleAddCatalogueItem = async (payload) => {
    if (backendOnline) {
      const resp = await fetch(`${API_BASE}/api/catalogue`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data.item) {
          setCatalogue((prev) => [data.item, ...prev]);
          return;
        }
      }
    }
    const nextIdx = Math.max(...catalogue.map((c) => c.index || 0), 0) + 1;
    const localItem = {
      id: `mc-${String(nextIdx).padStart(3, '0')}-${Date.now().toString().slice(-3)}`,
      index: nextIdx,
      card_number: payload.card_number || `N° ${nextIdx}`,
      volume: 'The Marrakech Collective',
      title_en: payload.title_en,
      title_fr: (payload.title_fr || payload.title_en).toUpperCase(),
      category: payload.category,
      description: payload.description || `${payload.title_en}. Handcrafted to order in Marrakech with partner artisans for medium & bulk B2B orders.`,
      skus: payload.skus || [],
      min_price_eur: payload.min_price_eur,
      max_price_eur: payload.max_price_eur,
      price_display: formatPriceDisplay(payload.min_price_eur, payload.max_price_eur),
      web_image: payload.image_data_url || payload.web_image || '/catalogue/card-001.jpg',
      has_ocr: false,
    };
    setCatalogue((prev) => [localItem, ...prev]);
  };

  const handleUpdateCatalogueItem = async (cardId, updates) => {
    if (backendOnline) {
      const resp = await fetch(`${API_BASE}/api/catalogue/${cardId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data.item) {
          setCatalogue((prev) => prev.map((c) => (c.id === cardId ? data.item : c)));
          return;
        }
      }
    }
    setCatalogue((prev) =>
      prev.map((c) => {
        if (c.id !== cardId) return c;
        const minP = updates.min_price_eur !== undefined ? updates.min_price_eur : c.min_price_eur;
        const maxP = updates.max_price_eur !== undefined ? updates.max_price_eur : c.max_price_eur;
        return {
          ...c,
          ...updates,
          web_image: updates.image_data_url || updates.web_image || c.web_image,
          price_display: formatPriceDisplay(minP, maxP),
        };
      })
    );
  };

  const handleDeleteCatalogueItem = async (cardId) => {
    setCatalogue((prev) => prev.filter((c) => c.id !== cardId));
    setSelectedCatalogueIds((prev) => {
      const next = new Set(prev);
      next.delete(cardId);
      return next;
    });
    if (backendOnline) {
      await fetch(`${API_BASE}/api/catalogue/${cardId}`, { method: 'DELETE' });
    }
  };

  const handleResetCatalogue = () => {
    localStorage.removeItem('atlas_craft_catalogue_v1');
    setCatalogue(SEED_CATALOGUE);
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

  const copyWhatsAppLink = () => {
    const clean = (artisanProfile.whatsapp || '+212632155430').replace(/[^0-9]/g, '');
    navigator.clipboard.writeText(`https://wa.me/${clean}`);
    setCopiedWa(true);
    setTimeout(() => setCopiedWa(false), 1800);
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowCopilot((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const executeCopilotAction = (action) => {
    if (!action) return;
    if (action.type === 'set_theme') {
      setTheme(action.value || 'dark');
    } else if (action.type === 'navigate') {
      if (action.country) setCountryFilter(action.country);
      if (action.tab) setActiveTab(action.tab);
    } else if (action.type === 'run_scan') {
      setActiveTab('scanner');
      setExternalScanTrigger({
        id: Date.now(),
        city: action.city || 'Paris',
        nicheId: action.nicheId || 'concept',
      });
    } else if (action.type === 'launch_pitch_swarm') {
      const targetCountry = action.country || 'All';
      setCountryFilter(targetCountry);
      setActiveTab('prospects');
      const pool = prospects.filter(
        (p) => (targetCountry === 'All' || p.country === targetCountry) && p.stage === 'New'
      );
      const queue = pool.length > 0 ? pool : prospects.filter((p) => targetCountry === 'All' || p.country === targetCountry);
      if (queue.length > 0) {
        setSwarmQueue(queue);
        setSwarmIndex(0);
        setOutreachProspect(queue[0]);
        setShowCopilot(false);
      }
    } else if (action.type === 'open_catalogue') {
      const cat = action.category || 'All';
      setSelectedCatalogueCategory(cat);
      setActiveTab('catalogue');
      if (action.autoSelectCount > 0) {
        const matches = catalogue
          .filter((c) => cat === 'All' || c.category === cat)
          .slice(0, action.autoSelectCount)
          .map((c) => c.id);
        selectManyCatalogue(matches);
      }
    } else if (action.type === 'open_url' && action.url) {
      window.open(action.url, '_blank', 'noreferrer');
    }
  };

  const dashboardContext = useMemo(
    () => ({
      totalProspects: prospects.length,
      untouchedCount: prospects.filter((p) => p.stage === 'New').length,
      missingEmailCount: prospects.filter((p) => !p.email).length,
      catalogueCount: catalogue.length,
      activeTab,
    }),
    [prospects, catalogue, activeTab]
  );

  const tabTitles = {
    swarm: 'Atlas Swarm Orchestrator — 5-Agent Autonomous B2B Engine',
    scanner: 'Scout & Live European Places Scanner',
    prospects: 'Suivi Prospects — European B2B CRM',
    radar: 'Radar Pulse — European Opportunity Overview',
    aiteam: 'AI Team (24/7) — Hermes, Curator & Export Agents',
    catalogue: 'The Marrakech Collective — Categorized Crafts',
    manage_catalogue: 'Manage Catalogue — Add, Edit & Remove Articles',
    visitors: 'Catalogue Visitors — Live Buyer Intent & GeoIP Radar',
    billing: 'Billing & Facturation — Auto-Entrepreneur Hassan Tiguidda',
    health: 'Alertes, Santé API & Daily Queue',
    guide: 'Guide Export Maroc → Europe & Scripts B2B',
  };

  const handleSelectTab = (tab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  const handleCreateProformaFromQuote = (quoteReq) => {
    if (!quoteReq) return;
    const rawItems = Array.isArray(quoteReq.items) ? quoteReq.items : [];
    const mappedItems = rawItems.map((it) => {
      const catMatch = catalogue.find(
        (c) => c.id === it.id || c.card_number === it.ref || (c.skus || []).includes(it.ref)
      );
      return {
        ref: it.ref || catMatch?.skus?.[0] || catMatch?.card_number || 'CRAFT',
        description: it.title || catMatch?.title_en || 'Moroccan Handcrafted Piece',
        qty: Number(it.qty) || 1,
        unit_price: Number(it.unit_price) || catMatch?.min_price_eur || 35,
      };
    });
    setDraftInvoicePrefill({
      id: Date.now(),
      client_name: quoteReq.buyer_name || quoteReq.visitor_ref || `Catalogue Guest (${quoteReq.city || quoteReq.country || 'EU'})`,
      client_country: quoteReq.buyer_location || [quoteReq.city, quoteReq.country].filter(Boolean).join(', ') || 'Europe',
      items: mappedItems,
      notes: `Generated from Online Catalogue Quote Bag (${new Date(quoteReq.timestamp || Date.now()).toLocaleDateString()}) · Made to order in Marrakech (typically 2–3+ weeks production) · Export shipping quoted per order.`,
    });
    setActiveTab('billing');
    setMobileMenuOpen(false);
  };

  return (
    <div className="kw-shell" data-theme={theme} style={{ background: 'var(--bg-dark)', color: 'var(--text-main)' }}>
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="kw-mobile-backdrop no-print"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Sidebar (Radar Pulse / Atlas OS v3.0 Style — Collapsible Drawer on Mobile) */}
      <aside className={`kw-sidebar no-print ${mobileMenuOpen ? 'mobile-open' : ''}`}>
        <div>
          {/* Brand Logo */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '4px 8px 14px', borderBottom: '1px solid var(--border-subtle)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 11,
                  background: 'linear-gradient(135deg, #e6a15c 0%, #b46927 100%)',
                  color: '#070a12',
                  display: 'grid',
                  placeItems: 'center',
                  boxShadow: '0 4px 14px rgba(230,161,92,0.35)',
                  flexShrink: 0,
                }}
              >
                <Radar size={20} strokeWidth={2.4} />
              </div>
              <div>
                <div style={{ fontWeight: 800, fontSize: '0.95rem', letterSpacing: '0.02em' }}>Atlas Craft Pulse</div>
                <div style={{ fontSize: '0.7rem', color: 'var(--gold-light)', fontWeight: 600 }}>Atlas OS • v3.1 · Cloud Sync</div>
              </div>
            </div>
            <button
              className="kw-mobile-close btn-ghost"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close menu"
              style={{ padding: 6 }}
            >
              <X size={18} />
            </button>
          </div>

          {/* Section 1: Prospection & Closing */}
          <div className="kw-section-label">Prospection & Closing</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <button className={`kw-nav-item ${activeTab === 'swarm' ? 'active' : ''}`} onClick={() => handleSelectTab('swarm')}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><Cpu size={16} /> Swarm Orchestrator</span>
              <span className="badge badge-gold" style={{ fontSize: '0.6rem', padding: '1px 6px' }}>5 AGENTS</span>
            </button>
            <button className={`kw-nav-item ${activeTab === 'scanner' ? 'active' : ''}`} onClick={() => handleSelectTab('scanner')}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><Radar size={16} /> Scout & Scanner</span>
              <span className="badge badge-sky" style={{ fontSize: '0.62rem', padding: '1px 6px' }}>90</span>
            </button>
            <button className={`kw-nav-item ${activeTab === 'prospects' ? 'active' : ''}`} onClick={() => handleSelectTab('prospects')}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><Users size={16} /> Suivi Prospects</span>
              <span className="badge badge-emerald" style={{ fontSize: '0.62rem', padding: '1px 6px' }}>{prospects.length}</span>
            </button>
            <button className={`kw-nav-item ${activeTab === 'radar' ? 'active' : ''}`} onClick={() => handleSelectTab('radar')}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><Compass size={16} /> Radar & Follow-Ups</span>
            </button>
            <button className={`kw-nav-item ${activeTab === 'aiteam' ? 'active' : ''}`} onClick={() => handleSelectTab('aiteam')}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><Bot size={16} /> AI Team</span>
              <span className="badge badge-gold" style={{ fontSize: '0.62rem', padding: '1px 6px' }}>24/7</span>
            </button>
          </div>

          {/* Section 2: Catalogue & Lookbooks */}
          <div className="kw-section-label">Catalogue & Offres</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <button className={`kw-nav-item ${activeTab === 'catalogue' ? 'active' : ''}`} onClick={() => handleSelectTab('catalogue')}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><Package size={16} /> Craft Catalogue</span>
              <span className="badge badge-gold" style={{ fontSize: '0.62rem', padding: '1px 6px' }}>{catalogue.length}</span>
            </button>
            <button className={`kw-nav-item ${activeTab === 'manage_catalogue' ? 'active' : ''}`} onClick={() => handleSelectTab('manage_catalogue')}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><Edit3 size={16} /> Edit Catalogue</span>
              <span className="badge badge-sky" style={{ fontSize: '0.6rem', padding: '1px 6px' }}>+/-</span>
            </button>
            <button className={`kw-nav-item ${activeTab === 'visitors' ? 'active' : ''}`} onClick={() => handleSelectTab('visitors')}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><Eye size={16} /> Catalogue Visitors</span>
              <span className="badge badge-emerald" style={{ fontSize: '0.6rem', padding: '1px 6px' }}>{visitorCount > 0 ? visitorCount : 'LIVE'}</span>
            </button>

            <a
              href="https://marrakech-collective-catalogue.vercel.app"
              target="_blank"
              rel="noreferrer"
              className="kw-nav-item"
              style={{ textDecoration: 'none', color: 'var(--gold-light)' }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><ExternalLink size={16} /> Website Catalogue</span>
              <span className="badge badge-emerald" style={{ fontSize: '0.6rem', padding: '1px 6px' }}>LIVE</span>
            </a>
          </div>

          {/* Section 3: Operations & Billing */}
          <div className="kw-section-label">Opérations & Billing</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <button className={`kw-nav-item ${activeTab === 'billing' ? 'active' : ''}`} onClick={() => handleSelectTab('billing')}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><FileText size={16} /> Billing / Factures</span>
              <span className="badge badge-purple" style={{ fontSize: '0.62rem', padding: '1px 6px' }}>0% TVA</span>
            </button>
            <button className={`kw-nav-item ${activeTab === 'health' ? 'active' : ''}`} onClick={() => handleSelectTab('health')}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><Activity size={16} /> Alertes & Santé</span>
            </button>
            <button className={`kw-nav-item ${activeTab === 'guide' ? 'active' : ''}`} onClick={() => handleSelectTab('guide')}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><BookOpen size={16} /> Guide Export</span>
            </button>
          </div>
        </div>

        {/* Sidebar Footer Quick Actions */}
        <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 7 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            <button className="btn-secondary" style={{ padding: '6px 8px', fontSize: '0.73rem' }} onClick={copyWhatsAppLink}>
              {copiedWa ? <Check size={12} color="#10b981" /> : <Copy size={12} />} {copiedWa ? 'Copied' : 'Lien WA'}
            </button>
            <button className="btn-secondary" style={{ padding: '6px 8px', fontSize: '0.73rem' }} onClick={() => setShowSettings(true)}>
              <Settings size={12} /> Settings
            </button>
          </div>
          <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textAlign: 'center', marginTop: 2 }}>
            Hassan Tiguidda · ICE 1161674000043
          </div>
        </div>
      </aside>

      {/* Main OS Workspace */}
      <div className="kw-main">
        {/* Top Command Bar */}
        <header className="kw-topbar no-print">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              className="kw-mobile-menu-btn btn-secondary"
              style={{ padding: '7px 10px' }}
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
            >
              <Menu size={18} />
            </button>
            <div>
              <div style={{ fontWeight: 800, fontSize: '0.98rem' }}>{tabTitles[activeTab] || 'Atlas Craft OS'}</div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                The Marrakech Collective · Made-to-Order Marrakech Craft Sourcing &amp; B2B Collections
              </div>
            </div>
          </div>

          {/* Quick Market Filter Chips */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            {[
              { label: '🇪🇺 All EU', val: 'All' },
              { label: '🇫🇷 France', val: 'France' },
              { label: '🇬🇧 UK', val: 'United Kingdom' },
              { label: '🇩🇪 Germany', val: 'Germany' },
              { label: '🇪🇸 Spain', val: 'Spain' },
              { label: '🇩🇰 Denmark', val: 'Denmark' },
            ].map((chip) => (
              <button
                key={chip.val}
                onClick={() => {
                  setCountryFilter(chip.val);
                  if (activeTab !== 'prospects') setActiveTab('prospects');
                }}
                style={{
                  padding: '4px 10px',
                  borderRadius: 999,
                  border: countryFilter === chip.val ? '1px solid var(--gold)' : '1px solid var(--border-subtle)',
                  background: countryFilter === chip.val ? 'rgba(230,161,92,0.18)' : 'transparent',
                  color: countryFilter === chip.val ? 'var(--gold-light)' : 'var(--text-secondary)',
                  fontSize: '0.74rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {chip.label}
              </button>
            ))}

            {selectedCatalogueIds.size > 0 && (
              <button
                className="badge badge-gold"
                style={{ cursor: 'pointer', padding: '5px 10px' }}
                onClick={() => setActiveTab('catalogue')}
              >
                <Sparkles size={12} /> Lookbook: {selectedCatalogueIds.size}
              </button>
            )}

            <button
              className="btn-primary"
              style={{ padding: '6px 12px', fontSize: '0.76rem' }}
              onClick={() => setShowCopilot(true)}
              title="Open Atlas Copilot AI Manager (Ctrl+K)"
            >
              <Bot size={14} /> Copilot <span style={{ opacity: 0.72, fontSize: '0.68rem' }}>⌘K</span>
            </button>

            <button
              className="btn-secondary"
              style={{ padding: '6px 10px', fontSize: '0.76rem' }}
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            >
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
              {theme === 'dark' ? 'Clair' : 'Sombre'}
            </button>

            <button
              onClick={loadCloudSync}
              className={`badge ${syncStatus === 'synced' ? 'badge-emerald' : syncStatus === 'syncing' ? 'badge-sky' : 'badge-muted'}`}
              style={{ cursor: 'pointer', padding: '5px 9px' }}
              title="CRM, Pitched Log & Invoices auto-sync between Laptop and Phone via Vercel Blob. Click to refresh."
            >
              <Cloud size={12} />
              {syncStatus === 'synced' ? 'Cloud Synced' : syncStatus === 'syncing' ? 'Syncing...' : backendOnline ? 'API Live' : 'Local Mode'}
            </button>
          </div>
        </header>

        {/* Active Module Content */}
        <main style={{ maxWidth: 1440, width: '100%', margin: '0 auto', padding: '20px 22px 48px', flex: 1 }}>
          {activeTab === 'swarm' && (
            <SwarmOrchestrator
              apiBase={API_BASE}
              prospects={prospects}
              catalogue={catalogue}
              pitchedMap={pitchedMap}
              visitorData={visitorData}
              googlePlacesConfigured={googlePlacesConfigured}
              savedPlaceIds={savedPlaceIds}
              isKnownInCrm={isKnownInCrm}
              mission={swarmMission}
              setMission={setSwarmMission}
              missionHistory={swarmHistory}
              setMissionHistory={setSwarmHistory}
              getPitchedInfo={getPitchedInfo}
              onMarkPitched={markAsPitched}
              onAddProspect={handleAddProspect}
              onBatchSendToCrm={handleBatchSendToCrm}
              onUpdateProspect={handleUpdateProspect}
              onOpenOutreach={(lead) => {
                setSwarmQueue([]);
                setSwarmIndex(0);
                setOutreachProspect(lead);
              }}
              onLaunchPitchSwarm={(queue) => {
                if (!queue || queue.length === 0) return;
                setSwarmQueue(queue);
                setSwarmIndex(0);
                setOutreachProspect(queue[0]);
              }}
              onCreateProformaFromQuote={handleCreateProformaFromQuote}
              onOpenSettings={() => setShowSettings(true)}
            />
          )}

          {activeTab === 'radar' && (
            <RadarAnalytics
              prospects={prospects}
              catalogue={catalogue}
              pitchedMap={pitchedMap}
              visitorData={visitorData}
              onOpenOutreach={(lead) => {
                setSwarmQueue([]);
                setSwarmIndex(0);
                setOutreachProspect(lead);
              }}
              onCreateProformaFromQuote={handleCreateProformaFromQuote}
              onSelectCountry={(c) => setCountryFilter(c)}
              onSelectCategory={(cat) => setSelectedCatalogueCategory(cat)}
              onNavigate={(tab) => handleSelectTab(tab)}
            />
          )}

          {activeTab === 'prospects' && (
            <ProspectsCRM
              prospects={prospects}
              catalogue={catalogue}
              countryFilter={countryFilter}
              onCountryFilterChange={setCountryFilter}
              onAddProspect={handleAddProspect}
              onBatchImportProspects={handleBatchImportProspects}
              backendOnline={backendOnline}
              onUpdateProspect={handleUpdateProspect}
              onUpdateStage={handleUpdateStage}
              onDeleteProspect={handleDeleteProspect}
              onOpenOutreach={(lead) => {
                setSwarmQueue([]);
                setSwarmIndex(0);
                setOutreachProspect(lead);
              }}
              onLaunchPitchSwarm={(queue) => {
                if (!queue || queue.length === 0) return;
                setSwarmQueue(queue);
                setSwarmIndex(0);
                setOutreachProspect(queue[0]);
              }}
              onOpenMatchedCatalogue={(cat) => {
                setSelectedCatalogueCategory(cat);
                setActiveTab('catalogue');
              }}
              getPitchedInfo={getPitchedInfo}
              apiBase={API_BASE}
              onRefresh={loadBackendData}
            />
          )}

          {/* Keep LivePlacesScanner mounted across tab switches & synced across Laptop <-> Mobile via Cloud Sync */}
          <div style={{ display: activeTab === 'scanner' ? 'block' : 'none' }}>
            <LivePlacesScanner
              apiBase={API_BASE}
              googlePlacesConfigured={googlePlacesConfigured}
              onOpenSettings={() => setShowSettings(true)}
              onSaveProspect={handleAddProspect}
              onBatchSendToCrm={handleBatchSendToCrm}
              onOpenOutreach={(lead) => setOutreachProspect(lead)}
              savedPlaceIds={savedPlaceIds}
              isKnownInCrm={isKnownInCrm}
              scannerState={scannerState}
              setScannerState={setScannerState}
              externalScanTrigger={externalScanTrigger}
              getPitchedInfo={getPitchedInfo}
              onMarkPitched={markAsPitched}
              onUnmarkPitched={unmarkPitched}
            />
          </div>

          {activeTab === 'aiteam' && (
            <AiTeamHub
              apiBase={API_BASE}
              catalogue={catalogue}
              artisanProfile={artisanProfile}
              onSelectRecommendedCards={(ids) => {
                selectManyCatalogue(ids);
                setActiveTab('catalogue');
              }}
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

          {activeTab === 'manage_catalogue' && (
            <CatalogueManager
              catalogue={catalogue}
              onAddArticle={handleAddCatalogueItem}
              onUpdateArticle={handleUpdateCatalogueItem}
              onDeleteArticle={handleDeleteCatalogueItem}
              onResetCatalogue={handleResetCatalogue}
              backendOnline={backendOnline}
            />
          )}

          {activeTab === 'visitors' && (
            <CatalogueVisitors
              apiBase={API_BASE}
              onOpenOutreach={(lead) => {
                setSwarmQueue([]);
                setSwarmIndex(0);
                setOutreachProspect(lead);
              }}
              onCreateProformaFromQuote={handleCreateProformaFromQuote}
              onRefreshParent={loadVisitorCount}
            />
          )}

          {activeTab === 'billing' && (
            <BillingStudio
              apiBase={API_BASE}
              backendOnline={backendOnline}
              catalogue={catalogue}
              prospects={prospects}
              artisanProfile={artisanProfile}
              invoices={invoices}
              setInvoices={setInvoices}
              draftPrefill={draftInvoicePrefill}
              onClearDraftPrefill={() => setDraftInvoicePrefill(null)}
            />
          )}

          {activeTab === 'health' && (
            <OperationsGuide
              mode="health"
              backendOnline={backendOnline}
              googlePlacesConfigured={googlePlacesConfigured}
              prospects={prospects}
              catalogue={catalogue}
              onOpenSettings={() => setShowSettings(true)}
            />
          )}

          {activeTab === 'guide' && (
            <OperationsGuide
              mode="guide"
              backendOnline={backendOnline}
              googlePlacesConfigured={googlePlacesConfigured}
              prospects={prospects}
              catalogue={catalogue}
              onOpenSettings={() => setShowSettings(true)}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      {outreachProspect && (
        <OutreachModal
          prospect={outreachProspect}
          swarmQueue={swarmQueue}
          swarmIndex={swarmIndex}
          onSwarmNext={() => {
            const nextIdx = swarmIndex + 1;
            if (nextIdx < swarmQueue.length) {
              setSwarmIndex(nextIdx);
              setOutreachProspect(swarmQueue[nextIdx]);
            } else {
              setSwarmQueue([]);
              setOutreachProspect(null);
            }
          }}
          selectedCatalogueItems={selectedCatalogueItems}
          apiBase={API_BASE}
          artisanProfile={artisanProfile}
          onClose={() => {
            setSwarmQueue([]);
            setOutreachProspect(null);
          }}
          onMarkStage={(id, stage) => {
            handleUpdateStage(id, stage);
            markAsPitched(outreachProspect, stage);
          }}
          onMarkPitched={markAsPitched}
          getPitchedInfo={getPitchedInfo}
          onUpdateProspect={handleUpdateProspect}
        />
      )}

      {showSettings && (
        <SettingsModal
          apiBase={API_BASE}
          backendOnline={backendOnline}
          artisanProfile={artisanProfile}
          googlePlacesConfigured={googlePlacesConfigured}
          onClose={() => setShowSettings(false)}
          onUpdateProfile={handleUpdateArtisanProfile}
          onSaved={loadBackendData}
        />
      )}

      <CopilotDrawer
        open={showCopilot}
        onClose={() => setShowCopilot(false)}
        apiBase={API_BASE}
        dashboardContext={dashboardContext}
        onExecuteAction={executeCopilotAction}
      />
    </div>
  );
}
