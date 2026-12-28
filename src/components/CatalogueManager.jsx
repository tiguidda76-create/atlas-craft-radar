import React, { useState, useMemo } from 'react';
import {
  Plus, Search, Edit3, Trash2, Upload, Save, X, Download,
  RotateCcw, Package, ExternalLink, CheckCircle2, Rocket, RefreshCw
} from 'lucide-react';

const DEFAULT_CATEGORIES = [
  'Wooden Tableware & Trays',
  'Furniture & Tables',
  'Lighting & Pendants',
  'Baskets & Straw Bags',
  'Mirrors & Wall Decor',
  'Home Decor & Objects',
  'Ceramics & Pottery',
  'Rugs & Textiles',
];

export default function CatalogueManager({
  catalogue,
  onAddArticle,
  onUpdateArticle,
  onDeleteArticle,
  onResetCatalogue,
  backendOnline,
}) {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('All');
  const [onlyMissingPrice, setOnlyMissingPrice] = useState(false);
  const [inlinePrices, setInlinePrices] = useState({});
  const [modalMode, setModalMode] = useState(null); // 'add' | 'edit' | null
  const [editingId, setEditingId] = useState(null);
  const [customCategory, setCustomCategory] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [publishing, setPublishing] = useState(false);

  const handlePublishOnline = async () => {
    setPublishing(true);
    setStatusMsg('Publishing updated catalogue live to https://marrakech-collective-catalogue.vercel.app ... (takes ~40s)');
    try {
      const resp = await fetch('/api/catalogue/publish-online', { method: 'POST' });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.detail || 'Publish failed');
      setStatusMsg(`Published! ${data.count} articles are now live at ${data.url}`);
    } catch (err) {
      setStatusMsg(`Publish note: ${err.message}. Run local START.bat (http://localhost:5173) to publish straight to Vercel in 1 click.`);
    } finally {
      setPublishing(false);
    }
  };

  const [form, setForm] = useState({
    title_en: '',
    title_fr: '',
    category: DEFAULT_CATEGORIES[0],
    card_number: '',
    min_price_eur: '',
    max_price_eur: '',
    skus_text: '',
    description: '',
    image_data_url: '',
    web_image: '/catalogue/card-001.jpg',
  });

  const allCategories = useMemo(() => {
    const set = new Set(DEFAULT_CATEGORIES);
    catalogue.forEach((c) => {
      if (c.category) set.add(c.category);
    });
    return Array.from(set);
  }, [catalogue]);

  const missingPriceCount = useMemo(
    () => catalogue.filter((it) => it.min_price_eur == null || it.min_price_eur === '').length,
    [catalogue]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalogue.filter((it) => {
      if (catFilter !== 'All' && it.category !== catFilter) return false;
      if (onlyMissingPrice && it.min_price_eur != null && it.min_price_eur !== '') return false;
      if (q) {
        const hay = `${it.title_en} ${it.title_fr} ${it.card_number} ${(it.skus || []).join(' ')} ${it.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [catalogue, catFilter, onlyMissingPrice, search]);

  const handleSaveInlinePrice = async (item) => {
    const draft = inlinePrices[item.id];
    if (!draft) return;
    const minP = draft.min === '' || draft.min === undefined ? null : Number(draft.min);
    const maxP = draft.max === '' || draft.max === undefined ? null : Number(draft.max);
    if (minP == null || Number.isNaN(minP)) return;
    await onUpdateArticle(item.id, {
      min_price_eur: minP,
      max_price_eur: maxP && !Number.isNaN(maxP) ? maxP : null,
    });
    setInlinePrices((prev) => {
      const next = { ...prev };
      delete next[item.id];
      return next;
    });
    setStatusMsg(`Saved EUR price for "${item.title_en}". Click "Publish Live to Website" when done.`);
  };

  const openAddModal = () => {
    setEditingId(null);
    setCustomCategory('');
    setForm({
      title_en: '',
      title_fr: '',
      category: catFilter !== 'All' ? catFilter : DEFAULT_CATEGORIES[0],
      card_number: `N° ${catalogue.length + 1}`,
      min_price_eur: '',
      max_price_eur: '',
      skus_text: '',
      description: '',
      image_data_url: '',
      web_image: '/catalogue/card-001.jpg',
    });
    setModalMode('add');
  };

  const openEditModal = (item) => {
    setEditingId(item.id);
    setCustomCategory('');
    setForm({
      title_en: item.title_en || '',
      title_fr: item.title_fr || '',
      category: item.category || DEFAULT_CATEGORIES[0],
      card_number: item.card_number || '',
      min_price_eur: item.min_price_eur ?? '',
      max_price_eur: item.max_price_eur ?? '',
      skus_text: (item.skus || []).join(', '),
      description: item.description || '',
      image_data_url: '',
      web_image: item.web_image || '/catalogue/card-001.jpg',
    });
    setModalMode('edit');
  };

  const handleImageFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, image_data_url: reader.result }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title_en.trim()) return;

    const finalCategory = customCategory.trim() || form.category;
    const minP = form.min_price_eur === '' ? null : Number(form.min_price_eur);
    const maxP = form.max_price_eur === '' ? null : Number(form.max_price_eur);
    const skus = form.skus_text
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      title_en: form.title_en.trim(),
      title_fr: (form.title_fr || form.title_en).trim(),
      category: finalCategory,
      card_number: form.card_number.trim(),
      min_price_eur: minP,
      max_price_eur: maxP,
      skus,
      description: form.description.trim(),
      image_data_url: form.image_data_url || undefined,
      web_image: form.image_data_url || form.web_image,
    };

    if (modalMode === 'add') {
      await onAddArticle(payload);
      setStatusMsg(`Added "${payload.title_en}" to ${finalCategory}.`);
    } else if (modalMode === 'edit' && editingId) {
      await onUpdateArticle(editingId, payload);
      setStatusMsg(`Updated "${payload.title_en}".`);
    }
    setModalMode(null);
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Remove "${item.title_en}" (${item.card_number}) from your catalogue?`)) return;
    await onDeleteArticle(item.id);
    setStatusMsg(`Removed "${item.title_en}" from catalogue.`);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(catalogue, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'catalogue.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Header Toolbar */}
      <div className="glass-card" style={{ padding: 22 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
              <span className="badge badge-gold">CATALOGUE EDITOR</span>
              <span className="badge badge-emerald">{catalogue.length} ARTICLES LIVE</span>
              {backendOnline && <span className="badge badge-sky">AUTO-SYNCS TO PUBLIC WEBSITE JSON</span>}
            </div>
            <h2 className="font-editorial" style={{ fontSize: '1.75rem', fontWeight: 700 }}>
              Manage Catalogue — Add, Edit or Remove Craft Articles
            </h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginTop: 2 }}>
              Upload new Moroccan craft photos, change categories or EUR prices, or delete discontinued pieces.
            </p>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {backendOnline && (
              <button
                className="btn-primary"
                style={{ background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: '#052e16' }}
                disabled={publishing}
                onClick={handlePublishOnline}
              >
                {publishing ? <RefreshCw size={15} className="spin" /> : <Rocket size={15} />}
                {publishing ? 'Publishing Online...' : 'Publish Live to Website'}
              </button>
            )}
            <a
              href="https://marrakech-collective-catalogue.vercel.app"
              target="_blank"
              rel="noreferrer"
              className="btn-secondary"
              style={{ textDecoration: 'none' }}
            >
              <ExternalLink size={15} /> View Public Site
            </a>
            <button className="btn-secondary" onClick={handleExportJson}>
              <Download size={15} /> Export JSON
            </button>
            {!backendOnline && (
              <button className="btn-ghost" onClick={onResetCatalogue} title="Restore default catalogue">
                <RotateCcw size={14} /> Reset
              </button>
            )}
            <button className="btn-primary" onClick={openAddModal}>
              <Plus size={16} /> Add New Article
            </button>
          </div>
        </div>

        {statusMsg && (
          <div style={{ marginTop: 12, fontSize: '0.82rem', color: '#6ee7b7', display: 'flex', alignItems: 'center', gap: 6 }}>
            <CheckCircle2 size={15} /> {statusMsg}
          </div>
        )}

        {/* Search & Category Filter */}
        <div style={{ display: 'flex', gap: 10, marginTop: 16, flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: '1 1 280px' }}>
            <Search size={15} color="#94a3b8" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              className="input-dark"
              style={{ width: '100%', paddingLeft: 35 }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search article title, Ref SKU, or card number..."
            />
          </div>
          <select
            className="input-dark"
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            style={{ minWidth: 220 }}
          >
            <option value="All">All Categories ({catalogue.length})</option>
            {allCategories.map((c) => (
              <option key={c} value={c}>
                {c} ({catalogue.filter((i) => i.category === c).length})
              </option>
            ))}
          </select>
          <button
            type="button"
            className={onlyMissingPrice ? 'btn-primary' : 'btn-secondary'}
            style={{ padding: '7px 13px', fontSize: '0.8rem' }}
            onClick={() => setOnlyMissingPrice((v) => !v)}
            title="Quickly filter and add EUR prices to articles currently showing Price on Request"
          >
            € Missing EUR Price ({missingPriceCount})
          </button>
        </div>
      </div>

      {/* Articles Management Table */}
      <div className="glass-card" style={{ overflowX: 'auto' }}>
        <table className="data-table">
          <thead>
            <tr>
              <th style={{ width: 68 }}>Photo</th>
              <th>Article & Ref</th>
              <th>Category</th>
              <th>Price (EUR)</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((item) => (
              <tr key={item.id}>
                <td>
                  <img
                    src={item.web_image}
                    alt={item.title_en}
                    loading="lazy"
                    style={{ width: 48, height: 62, objectFit: 'cover', borderRadius: 7, display: 'block', border: '1px solid var(--border-subtle)' }}
                  />
                </td>
                <td style={{ minWidth: 260 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <span className="badge badge-gold" style={{ fontSize: '0.67rem' }}>{item.card_number}</span>
                    <strong style={{ fontSize: '0.88rem' }}>{item.title_en}</strong>
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>{item.title_fr}</div>
                  {item.skus?.length > 0 && (
                    <div style={{ fontSize: '0.71rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                      {item.skus.join(' · ')}
                    </div>
                  )}
                </td>
                <td>
                  <span className="badge badge-sky">{item.category}</span>
                </td>
                <td style={{ fontWeight: 700, color: 'var(--gold-light)', whiteSpace: 'nowrap' }}>
                  {item.min_price_eur != null ? (
                    <span>{item.price_display}</span>
                  ) : (
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <input
                        type="number"
                        className="input-dark"
                        style={{ width: 66, padding: '4px 7px', fontSize: '0.76rem' }}
                        placeholder="Min €"
                        value={inlinePrices[item.id]?.min ?? ''}
                        onChange={(e) =>
                          setInlinePrices((prev) => ({
                            ...prev,
                            [item.id]: { ...(prev[item.id] || {}), min: e.target.value },
                          }))
                        }
                      />
                      <input
                        type="number"
                        className="input-dark"
                        style={{ width: 66, padding: '4px 7px', fontSize: '0.76rem' }}
                        placeholder="Max €"
                        value={inlinePrices[item.id]?.max ?? ''}
                        onChange={(e) =>
                          setInlinePrices((prev) => ({
                            ...prev,
                            [item.id]: { ...(prev[item.id] || {}), max: e.target.value },
                          }))
                        }
                      />
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ padding: '4px 8px', fontSize: '0.72rem' }}
                        disabled={!inlinePrices[item.id]?.min}
                        onClick={() => handleSaveInlinePrice(item)}
                      >
                        <Save size={12} />
                      </button>
                    </div>
                  )}
                </td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                  <div style={{ display: 'inline-flex', gap: 6 }}>
                    <button
                      className="btn-secondary"
                      style={{ padding: '6px 11px', fontSize: '0.77rem' }}
                      onClick={() => openEditModal(item)}
                    >
                      <Edit3 size={13} /> Edit
                    </button>
                    <button
                      className="btn-ghost"
                      style={{ padding: '6px 9px', color: '#fca5a5', border: '1px solid rgba(239,68,68,0.28)' }}
                      onClick={() => handleDelete(item)}
                      title="Delete Article"
                    >
                      <Trash2 size={14} /> Remove
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>
                  No articles match this filter. Click <strong>+ Add New Article</strong> to create one.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Article Modal */}
      {modalMode && (
        <div className="modal-backdrop" onClick={() => setModalMode(null)}>
          <div
            className="glass-card"
            style={{ width: '100%', maxWidth: 680, maxHeight: '92vh', overflowY: 'auto', padding: 24 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                <Package size={20} color="#e6a15c" />
                <h3 style={{ fontSize: '1.15rem', fontWeight: 800 }}>
                  {modalMode === 'add' ? 'Add New Moroccan Craft Article' : 'Edit Craft Article'}
                </h3>
              </div>
              <button className="btn-ghost" onClick={() => setModalMode(null)}><X size={18} /></button>
            </div>

            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {/* Image Upload + Preview */}
              <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
                <img
                  src={form.image_data_url || form.web_image}
                  alt="Preview"
                  style={{ width: 92, height: 118, objectFit: 'cover', borderRadius: 10, border: '1px solid var(--border-gold)', background: '#090d16' }}
                />
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <label className="btn-secondary" style={{ width: 'fit-content', cursor: 'pointer' }}>
                    <Upload size={15} /> Upload Photo from PC
                    <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleImageFile} />
                  </label>
                  <input
                    type="text"
                    className="input-dark"
                    placeholder="Or paste Image URL (/catalogue/card-001.jpg or https://...)"
                    value={form.web_image}
                    onChange={(e) => setForm({ ...form, web_image: e.target.value, image_data_url: '' })}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>English Title *</label>
                  <input
                    required
                    className="input-dark"
                    style={{ width: '100%', marginTop: 4 }}
                    value={form.title_en}
                    onChange={(e) => setForm({ ...form, title_en: e.target.value })}
                    placeholder="e.g., Handmade Brass Star Pendant Lamp"
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>French Title</label>
                  <input
                    className="input-dark"
                    style={{ width: '100%', marginTop: 4 }}
                    value={form.title_fr}
                    onChange={(e) => setForm({ ...form, title_fr: e.target.value })}
                    placeholder="e.g., SUSPENSION ÉTOILE EN LAITON"
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Category</label>
                  <select
                    className="input-dark"
                    style={{ width: '100%', marginTop: 4 }}
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                  >
                    {allCategories.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Or Create New Category (optional)</label>
                  <input
                    className="input-dark"
                    style={{ width: '100%', marginTop: 4 }}
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value)}
                    placeholder="e.g., Leather Babouches & Bags"
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
                <div>
                  <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Card / Ref #</label>
                  <input
                    className="input-dark"
                    style={{ width: '100%', marginTop: 4 }}
                    value={form.card_number}
                    onChange={(e) => setForm({ ...form, card_number: e.target.value })}
                    placeholder="N° 152"
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Min Price (EUR)</label>
                  <input
                    type="number"
                    step="0.5"
                    className="input-dark"
                    style={{ width: '100%', marginTop: 4 }}
                    value={form.min_price_eur}
                    onChange={(e) => setForm({ ...form, min_price_eur: e.target.value })}
                    placeholder="25"
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Max Price (EUR, opt.)</label>
                  <input
                    type="number"
                    step="0.5"
                    className="input-dark"
                    style={{ width: '100%', marginTop: 4 }}
                    value={form.max_price_eur}
                    onChange={(e) => setForm({ ...form, max_price_eur: e.target.value })}
                    placeholder="65"
                  />
                </div>
              </div>

              <div>
                <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>SKU References (comma-separated)</label>
                <input
                  className="input-dark"
                  style={{ width: '100%', marginTop: 4 }}
                  value={form.skus_text}
                  onChange={(e) => setForm({ ...form, skus_text: e.target.value })}
                  placeholder="Ref. 9901-S1, Ref. 9901-S2"
                />
              </div>

              <div>
                <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Description</label>
                <textarea
                  className="input-dark"
                  rows={3}
                  style={{ width: '100%', marginTop: 4 }}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Materials, dimensions, artisan details, made-to-order lead time..."
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
                <button type="button" className="btn-secondary" onClick={() => setModalMode(null)}>Cancel</button>
                <button type="submit" className="btn-primary">
                  <Save size={15} /> {modalMode === 'add' ? 'Add Article to Catalogue' : 'Save Article Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
