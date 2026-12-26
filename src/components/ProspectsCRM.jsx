import React, { useState, useMemo, useRef } from 'react';
import {
  Search, Plus, Download, Upload, Send, ExternalLink, Package,
  Columns, List, Trash2, X, Globe, Sparkles, Zap, RefreshCw, Mail, Instagram, Square
} from 'lucide-react';

const STAGES = ['New', 'Contacted', 'Catalogue Sent', 'Sample Requested', 'Negotiating', 'Client'];
const CLIENT_TYPES = ['Wholesaler / B2B', 'Physical Boutique', 'Concept Store', 'Online Shop'];
const CATEGORIES = [
  'Wooden Tableware & Trays',
  'Furniture & Tables',
  'Lighting & Pendants',
  'Baskets & Straw Bags',
  'Mirrors & Wall Decor',
  'Home Decor & Objects',
  'Ceramics & Pottery',
  'Rugs & Textiles',
];

const STAGE_BADGE = {
  New: 'badge-muted',
  Contacted: 'badge-sky',
  'Catalogue Sent': 'badge-purple',
  'Sample Requested': 'badge-gold',
  Negotiating: 'badge-gold',
  Client: 'badge-emerald',
};

export default function ProspectsCRM({
  prospects,
  catalogue,
  countryFilter,
  onCountryFilterChange,
  onAddProspect,
  onBatchImportProspects,
  backendOnline,
  onUpdateProspect,
  onUpdateStage,
  onDeleteProspect,
  onOpenOutreach,
  onLaunchPitchSwarm,
  onOpenMatchedCatalogue,
  getPitchedInfo,
  apiBase,
  onRefresh,
}) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [stageFilter, setStageFilter] = useState('All');
  const [catFilter, setCatFilter] = useState('All');
  const [viewMode, setViewMode] = useState('table'); // table | kanban
  const [showAddModal, setShowAddModal] = useState(false);
  const [importMsg, setImportMsg] = useState('');
  const [swarmProgress, setSwarmProgress] = useState(null);
  const [huntingRowId, setHuntingRowId] = useState(null);
  const stopSwarmRef = useRef(false);
  const fileRef = useRef(null);

  const [newLead, setNewLead] = useState({
    name: '',
    country: 'France',
    city: '',
    client_type: 'Physical Boutique',
    website: '',
    email: '',
    phone: '',
    language: 'fr',
    categories: ['Lighting & Pendants', 'Baskets & Straw Bags'],
    focus_notes: '',
    fit_score: 88,
  });

  const countries = useMemo(
    () => ['All', ...Array.from(new Set(prospects.map((p) => p.country))).sort()],
    [prospects]
  );

  const catalogueCounts = useMemo(() => {
    const m = {};
    catalogue.forEach((c) => {
      m[c.category] = (m[c.category] || 0) + 1;
    });
    return m;
  }, [catalogue]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return prospects.filter((p) => {
      if (countryFilter !== 'All' && p.country !== countryFilter) return false;
      if (typeFilter !== 'All' && p.client_type !== typeFilter) return false;
      if (stageFilter !== 'All' && p.stage !== stageFilter) return false;
      if (catFilter !== 'All' && !(p.categories || []).includes(catFilter)) return false;
      if (q) {
        const hay = `${p.name} ${p.country} ${p.city} ${p.focus_notes} ${p.website} ${p.email}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [prospects, countryFilter, typeFilter, stageFilter, catFilter, search]);

  const countMatchedPieces = (lead) => {
    const cats = new Set(lead.categories || []);
    let total = 0;
    cats.forEach((c) => {
      total += catalogueCounts[c] || 0;
    });
    return total || catalogue.length;
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newLead.name.trim()) return;
    await onAddProspect(newLead);
    setShowAddModal(false);
    setNewLead({
      name: '',
      country: 'France',
      city: '',
      client_type: 'Physical Boutique',
      website: '',
      email: '',
      phone: '',
      language: 'fr',
      categories: ['Lighting & Pendants', 'Baskets & Straw Bags'],
      focus_notes: '',
      fit_score: 88,
    });
  };

  const enrichSingleLead = async (lead) => {
    if (!lead.website) return null;
    setHuntingRowId(lead.id);
    try {
      const resp = await fetch(`${apiBase}/api/enrich/website`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ website: lead.website }),
      });
      if (!resp.ok) return null;
      const data = await resp.json();
      const patch = {};
      if (data.email) patch.email = data.email;
      if (data.instagram) patch.instagram = data.instagram;
      if (data.whatsapp && !lead.phone) patch.phone = data.whatsapp;
      if (Object.keys(patch).length > 0 && onUpdateProspect) {
        await onUpdateProspect(lead.id, patch);
      }
      return data;
    } catch {
      return null;
    } finally {
      setHuntingRowId(null);
    }
  };

  const runEmailSwarm = async () => {
    const targets = filtered.filter(
      (p) => !p.email && p.website && !p.website.includes('google.com/maps') && !p.website.includes('instagram.com')
    );
    if (targets.length === 0) {
      setImportMsg('All filtered prospects with websites already have emails!');
      return;
    }
    stopSwarmRef.current = false;
    let foundCount = 0;
    for (let i = 0; i < targets.length; i++) {
      if (stopSwarmRef.current) break;
      const t = targets[i];
      setSwarmProgress({ current: i + 1, total: targets.length, name: t.name, found: foundCount });
      const res = await enrichSingleLead(t);
      if (res?.email || res?.instagram) foundCount++;
    }
    setSwarmProgress(null);
    setImportMsg(`Email & IG Swarm finished: enriched ${foundCount} / ${targets.length} European prospects!`);
  };

  const parseCsvClientSide = (csvText) => {
    const lines = String(csvText || '')
      .replace(/^\uFEFF/, '')
      .split(/\r?\n/)
      .filter((l) => l.trim().length > 0);
    if (lines.length < 2) return [];
    const delimiter = (lines[0].match(/;/g) || []).length > (lines[0].match(/,/g) || []).length ? ';' : ',';
    const parseRow = (line) => {
      const cols = [];
      let cur = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (inQuotes) {
          if (ch === '"' && line[i + 1] === '"') {
            cur += '"';
            i++;
          } else if (ch === '"') {
            inQuotes = false;
          } else {
            cur += ch;
          }
        } else if (ch === '"') {
          inQuotes = true;
        } else if (ch === delimiter) {
          cols.push(cur.trim());
          cur = '';
        } else {
          cur += ch;
        }
      }
      cols.push(cur.trim());
      return cols;
    };

    const headers = parseRow(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
    const pickCol = (row, aliases) => {
      for (const a of aliases) {
        const idx = headers.indexOf(a);
        if (idx !== -1 && row[idx]) return row[idx];
      }
      return '';
    };

    const leads = [];
    for (let i = 1; i < lines.length; i++) {
      const row = parseRow(lines[i]);
      const name = pickCol(row, ['name', 'boutique', 'company', 'shop', 'store', 'nom']);
      const email = pickCol(row, ['email', 'mail', 'emailaddress', 'courriel']);
      if (!name && !email) continue;
      leads.push({
        name: name || email.split('@')[0],
        country: pickCol(row, ['country', 'pays']) || 'Europe',
        city: pickCol(row, ['city', 'ville']),
        email,
        phone: pickCol(row, ['phone', 'whatsapp', 'tel', 'telephone']),
        website: pickCol(row, ['website', 'url', 'site', 'web']),
        instagram: pickCol(row, ['instagram', 'ig']),
        client_type: pickCol(row, ['clienttype', 'type', 'category']) || 'Concept Store',
        focus_notes: pickCol(row, ['notes', 'focusnotes', 'description']),
        stage: pickCol(row, ['stage', 'status']) || 'New',
      });
    }
    return leads;
  };

  const handleImportCsv = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const csvText = await file.text();
      if (backendOnline) {
        const resp = await fetch(`${apiBase}/api/prospects/import-csv`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ csv_text: csvText }),
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.detail || 'CSV import failed');
        setImportMsg(`Imported ${data.added} new leads (${data.skipped_duplicates} duplicates skipped).`);
        onRefresh();
      } else {
        const parsedLeads = parseCsvClientSide(csvText);
        if (parsedLeads.length === 0) {
          setImportMsg('No valid rows found in CSV (expected columns like name, email, country, website).');
        } else if (onBatchImportProspects) {
          const { added, skipped } = onBatchImportProspects(parsedLeads);
          setImportMsg(`Imported ${added} new leads (${skipped} duplicates skipped) & synced to Cloud CRM!`);
        }
      }
    } catch (err) {
      setImportMsg(`Import error: ${err.message}`);
    }
    e.target.value = '';
  };

  const toggleNewLeadCat = (cat) => {
    setNewLead((prev) => ({
      ...prev,
      categories: prev.categories.includes(cat)
        ? prev.categories.filter((c) => c !== cat)
        : [...prev.categories, cat],
    }));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Filter & Actions Toolbar */}
      <div className="glass-card" style={{ padding: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
          <div>
            <h2 style={{ fontSize: '1.2rem', fontWeight: 800 }}>
              European Prospects Radar CRM ({filtered.length} / {prospects.length})
            </h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Wholesalers, physical boutiques, concept stores & online shops — auto-matched to your 151 craft cards.
            </p>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {!swarmProgress ? (
              <button
                className="btn-secondary"
                style={{ borderColor: 'rgba(56,189,248,0.45)', color: '#7dd3fc' }}
                onClick={runEmailSwarm}
                title="Automatically crawl websites of filtered prospects to find Emails & Instagram handles"
              >
                <Zap size={15} /> Swarm Find Emails
              </button>
            ) : (
              <button
                className="btn-secondary"
                style={{ borderColor: 'rgba(239,68,68,0.5)', color: '#fca5a5' }}
                onClick={() => {
                  stopSwarmRef.current = true;
                }}
              >
                <Square size={14} /> Stop Swarm ({swarmProgress.current}/{swarmProgress.total})
              </button>
            )}
            <button
              className="btn-primary"
              style={{ background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: '#052e16' }}
              disabled={filtered.length === 0}
              onClick={() => {
                const queue = filtered.filter((p) => p.stage === 'New');
                onLaunchPitchSwarm(queue.length > 0 ? queue : filtered);
              }}
              title="Rapid-fire through filtered leads with Auto-Find Email + 1-click Gmail/WA/IG"
            >
              <Zap size={15} /> Pitch Swarm ({filtered.filter((p) => p.stage === 'New').length || filtered.length})
            </button>
            <button
              className="btn-secondary"
              onClick={() => setViewMode(viewMode === 'table' ? 'kanban' : 'table')}
            >
              {viewMode === 'table' ? <Columns size={15} /> : <List size={15} />}
              {viewMode === 'table' ? 'Pipeline Board' : 'Table View'}
            </button>
            <input ref={fileRef} type="file" accept=".csv" style={{ display: 'none' }} onChange={handleImportCsv} />
            <button className="btn-secondary" onClick={() => fileRef.current?.click()}>
              <Upload size={15} /> Import CSV
            </button>
            <a
              href={`${apiBase}/api/prospects/export-csv`}
              className="btn-secondary"
              style={{ textDecoration: 'none' }}
            >
              <Download size={15} /> Export CSV
            </a>
            <button className="btn-primary" onClick={() => setShowAddModal(true)}>
              <Plus size={15} /> Add Client
            </button>
          </div>
        </div>

        {swarmProgress && (
          <div style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: '#7dd3fc', marginBottom: 4 }}>
              <span>Swarm Hunting Contact: <strong>{swarmProgress.name}</strong></span>
              <span>{swarmProgress.current} / {swarmProgress.total} ({swarmProgress.found} enriched)</span>
            </div>
            <div style={{ height: 6, borderRadius: 99, background: 'rgba(148,163,184,0.16)', overflow: 'hidden' }}>
              <div style={{ width: `${Math.round((swarmProgress.current / swarmProgress.total) * 100)}%`, height: '100%', background: 'linear-gradient(90deg, #38bdf8, #10b981)' }} />
            </div>
          </div>
        )}

        {importMsg && (
          <div style={{ marginBottom: 12, fontSize: '0.82rem', color: '#6ee7b7' }}>{importMsg}</div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))', gap: 10 }}>
          <div style={{ position: 'relative', gridColumn: 'span 2' }}>
            <Search size={15} color="#94a3b8" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              className="input-dark"
              style={{ width: '100%', paddingLeft: 35 }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search shop name, city, website, craft keyword..."
            />
          </div>

          <select className="input-dark" value={countryFilter} onChange={(e) => onCountryFilterChange(e.target.value)}>
            {countries.map((c) => (
              <option key={c} value={c}>{c === 'All' ? 'All Countries' : c}</option>
            ))}
          </select>

          <select className="input-dark" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            <option value="All">All Buyer Types</option>
            {CLIENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>

          <select className="input-dark" value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
            <option value="All">All Craft Interests</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>

          <select className="input-dark" value={stageFilter} onChange={(e) => setStageFilter(e.target.value)}>
            <option value="All">All Pipeline Stages</option>
            {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>

      {/* TABLE VIEW */}
      {viewMode === 'table' ? (
        <div className="glass-card" style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Business & Location</th>
                <th>Type</th>
                <th>Craft Match (151 Cards)</th>
                <th>Fit</th>
                <th>Stage</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((lead) => (
                <tr key={lead.id}>
                  <td style={{ minWidth: 230 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>{lead.name}</span>
                      {((getPitchedInfo && getPitchedInfo(lead)) || lead.stage !== 'New') && (
                        <span className="badge badge-emerald" style={{ fontSize: '0.65rem' }}>
                          ✓ PITCHED{getPitchedInfo && getPitchedInfo(lead)?.channel ? ` (${getPitchedInfo(lead).channel})` : ''}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 2 }}>
                      {lead.country}{lead.city ? ` · ${lead.city}` : ''}
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                      {lead.email && (
                        <span className="badge badge-sky" style={{ fontSize: '0.67rem' }}>
                          <Mail size={10} /> {lead.email}
                        </span>
                      )}
                      {lead.instagram && (
                        <a href={lead.instagram} target="_blank" rel="noreferrer" className="badge badge-purple" style={{ fontSize: '0.67rem', textDecoration: 'none' }}>
                          <Instagram size={10} /> IG
                        </a>
                      )}
                    </div>
                    {lead.focus_notes && (
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginTop: 3, maxWidth: 330 }}>
                        {lead.focus_notes}
                      </div>
                    )}
                  </td>

                  <td>
                    <span className={`badge ${lead.client_type.includes('Wholesaler') ? 'badge-gold' : lead.client_type.includes('Online') ? 'badge-sky' : 'badge-emerald'}`}>
                      {lead.client_type}
                    </span>
                  </td>

                  <td style={{ minWidth: 210 }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                      {(lead.categories || []).slice(0, 3).map((c) => (
                        <span key={c} className="badge badge-muted" style={{ fontSize: '0.67rem' }}>{c}</span>
                      ))}
                    </div>
                    <button
                      className="btn-ghost"
                      style={{ padding: '2px 0', marginTop: 4, fontSize: '0.73rem', color: 'var(--gold-light)' }}
                      onClick={() => onOpenMatchedCatalogue((lead.categories || [])[0] || 'All')}
                    >
                      <Package size={12} /> {countMatchedPieces(lead)} matching cards →
                    </button>
                  </td>

                  <td>
                    <span className={`badge ${lead.fit_score >= 90 ? 'badge-emerald' : 'badge-gold'}`}>
                      {lead.fit_score}/100
                    </span>
                  </td>

                  <td>
                    <select
                      className="input-dark"
                      style={{ padding: '5px 8px', fontSize: '0.77rem' }}
                      value={lead.stage}
                      onChange={(e) => onUpdateStage(lead.id, e.target.value)}
                    >
                      {STAGES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </td>

                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <div style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                      {lead.website && !lead.email && (
                        <button
                          className="btn-ghost"
                          style={{ padding: '6px 8px', color: '#7dd3fc' }}
                          disabled={huntingRowId === lead.id}
                          onClick={() => enrichSingleLead(lead)}
                          title="Auto-Find Email & Instagram from website"
                        >
                          {huntingRowId === lead.id ? <RefreshCw size={13} className="spin" /> : <Search size={13} />}
                        </button>
                      )}
                      {lead.website && (
                        <a
                          href={lead.website}
                          target="_blank"
                          rel="noreferrer"
                          className="btn-ghost"
                          style={{ padding: '6px 8px', textDecoration: 'none' }}
                          title="Visit Website"
                        >
                          <Globe size={14} />
                        </a>
                      )}
                      <button
                        className="btn-primary"
                        style={{ padding: '6px 11px', fontSize: '0.77rem' }}
                        onClick={() => onOpenOutreach(lead)}
                      >
                        <Send size={13} /> Pitch
                      </button>
                      <button
                        className="btn-ghost"
                        style={{ padding: '6px 7px', color: '#fca5a5' }}
                        onClick={() => onDeleteProspect(lead.id)}
                        title="Remove"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        /* KANBAN PIPELINE VIEW */
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
          {STAGES.map((stage) => {
            const stageLeads = filtered.filter((l) => l.stage === stage);
            return (
              <div key={stage} className="glass-card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 8, borderBottom: '1px solid var(--border-subtle)' }}>
                  <span className={`badge ${STAGE_BADGE[stage]}`}>{stage}</span>
                  <strong style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{stageLeads.length}</strong>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 540, overflowY: 'auto' }}>
                  {stageLeads.map((lead) => (
                    <div key={lead.id} className="glass-panel" style={{ padding: 11 }}>
                      <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>{lead.name}</div>
                      <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: 2 }}>
                        {lead.country} · {lead.client_type}
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                        <span className="badge badge-gold" style={{ fontSize: '0.67rem' }}>Fit {lead.fit_score}</span>
                        <button
                          className="btn-ghost"
                          style={{ padding: '3px 7px', fontSize: '0.73rem', color: 'var(--gold-light)' }}
                          onClick={() => onOpenOutreach(lead)}
                        >
                          <Send size={12} /> Pitch
                        </button>
                      </div>
                    </div>
                  ))}
                  {stageLeads.length === 0 && (
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', textAlign: 'center', padding: 16 }}>
                      No leads in this stage
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Prospect Modal */}
      {showAddModal && (
        <div className="modal-backdrop" onClick={() => setShowAddModal(false)}>
          <div
            className="glass-card"
            style={{ width: '100%', maxWidth: 560, maxHeight: '90vh', overflowY: 'auto', padding: 24 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 800 }}>Add New European Client Lead</h3>
              <button className="btn-ghost" onClick={() => setShowAddModal(false)}><X size={18} /></button>
            </div>

            <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <input
                required
                className="input-dark"
                placeholder="Shop / Wholesaler Name *"
                value={newLead.name}
                onChange={(e) => setNewLead({ ...newLead, name: e.target.value })}
              />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <input
                  className="input-dark"
                  placeholder="Country (e.g. France)"
                  value={newLead.country}
                  onChange={(e) => setNewLead({ ...newLead, country: e.target.value })}
                />
                <input
                  className="input-dark"
                  placeholder="City (e.g. Paris)"
                  value={newLead.city}
                  onChange={(e) => setNewLead({ ...newLead, city: e.target.value })}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <select
                  className="input-dark"
                  value={newLead.client_type}
                  onChange={(e) => setNewLead({ ...newLead, client_type: e.target.value })}
                >
                  {CLIENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <select
                  className="input-dark"
                  value={newLead.language}
                  onChange={(e) => setNewLead({ ...newLead, language: e.target.value })}
                >
                  <option value="en">Language: English</option>
                  <option value="fr">Language: French</option>
                  <option value="es">Language: Spanish</option>
                  <option value="de">Language: German</option>
                  <option value="it">Language: Italian</option>
                  <option value="nl">Language: Dutch</option>
                </select>
              </div>
              <input
                className="input-dark"
                placeholder="Website URL (https://...)"
                value={newLead.website}
                onChange={(e) => setNewLead({ ...newLead, website: e.target.value })}
              />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <input
                  className="input-dark"
                  placeholder="Email (optional)"
                  value={newLead.email}
                  onChange={(e) => setNewLead({ ...newLead, email: e.target.value })}
                />
                <input
                  className="input-dark"
                  placeholder="Phone / WhatsApp (optional)"
                  value={newLead.phone}
                  onChange={(e) => setNewLead({ ...newLead, phone: e.target.value })}
                />
              </div>
              <div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginBottom: 6 }}>Matched Craft Categories</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {CATEGORIES.map((cat) => {
                    const active = newLead.categories.includes(cat);
                    return (
                      <button
                        type="button"
                        key={cat}
                        onClick={() => toggleNewLeadCat(cat)}
                        className={`badge ${active ? 'badge-gold' : 'badge-muted'}`}
                        style={{ cursor: 'pointer' }}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>
              <textarea
                className="input-dark"
                rows={3}
                placeholder="Notes on what Moroccan crafts they sell or want..."
                value={newLead.focus_notes}
                onChange={(e) => setNewLead({ ...newLead, focus_notes: e.target.value })}
              />
              <button type="submit" className="btn-primary" style={{ marginTop: 6 }}>
                <Sparkles size={15} /> Save Lead to Radar CRM
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
