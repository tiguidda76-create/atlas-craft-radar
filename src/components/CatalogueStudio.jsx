import React, { useState, useMemo } from 'react';
import {
  Search, CheckSquare, Square, Printer, X, Eye, Edit3, Save,
  Sparkles, Package, Filter, Layers, CheckCircle2, Trash2, ExternalLink, Copy, Check
} from 'lucide-react';

const ALL_CATEGORIES = [
  'Wooden Tableware & Trays',
  'Furniture & Tables',
  'Lighting & Pendants',
  'Baskets & Straw Bags',
  'Mirrors & Wall Decor',
  'Home Decor & Objects',
  'Ceramics & Pottery',
  'Rugs & Textiles',
];

export default function CatalogueStudio({
  catalogue,
  selectedCategory,
  onSelectCategory,
  selectedIds,
  onToggleSelect,
  onSelectMany,
  onClearSelection,
  onUpdateItem,
  artisanProfile,
}) {
  const [search, setSearch] = useState('');
  const [styleFilter, setStyleFilter] = useState('all'); // all | editorial | photo
  const [lightboxItem, setLightboxItem] = useState(null);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [showLookbookModal, setShowLookbookModal] = useState(false);
  const [lookbookClientName, setLookbookClientName] = useState('European Boutique Partner');
  const [includeBankOnPdf, setIncludeBankOnPdf] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const categoryCounts = useMemo(() => {
    const map = {};
    catalogue.forEach((c) => {
      map[c.category] = (map[c.category] || 0) + 1;
    });
    return map;
  }, [catalogue]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalogue.filter((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (styleFilter === 'editorial' && !item.has_ocr) return false;
      if (styleFilter === 'photo' && item.has_ocr) return false;
      if (q) {
        const hay = `${item.title_en} ${item.title_fr} ${item.card_number} ${(item.skus || []).join(' ')} ${item.category} ${item.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [catalogue, selectedCategory, styleFilter, search]);

  const selectedItems = useMemo(
    () => catalogue.filter((c) => selectedIds.has(c.id)),
    [catalogue, selectedIds]
  );

  const openLightbox = (item) => {
    setLightboxItem(item);
    setEditing(false);
    setEditForm({
      title_en: item.title_en,
      title_fr: item.title_fr,
      category: item.category,
      min_price_eur: item.min_price_eur ?? '',
      description: item.description,
    });
  };

  const handleSaveEdit = async () => {
    if (!lightboxItem) return;
    const updated = {
      ...editForm,
      min_price_eur: editForm.min_price_eur === '' ? null : Number(editForm.min_price_eur),
    };
    await onUpdateItem(lightboxItem.id, updated);
    setLightboxItem((prev) => ({
      ...prev,
      ...updated,
      price_display: updated.min_price_eur ? `From ${updated.min_price_eur} €` : prev.price_display,
    }));
    setEditing(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Top Header & Category Filter Strip */}
      <div className="glass-card no-print" style={{ padding: 22 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6, flexWrap: 'wrap' }}>
              <span className="badge badge-gold">THE MARRAKECH COLLECTIVE</span>
              <span className="badge badge-emerald">{catalogue.length} FINISHED CARDS ORGANIZED</span>
              <span className="badge badge-sky">MADE TO ORDER · B2B EUR PRICING</span>
            </div>
            <h2 className="font-editorial" style={{ fontSize: '1.75rem', fontWeight: 700 }}>
              Categorized Moroccan Craft Catalogue
            </h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.86rem', marginTop: 2 }}>
              Browse all {catalogue.length} crafts organized by category, select pieces for any European client, and export a custom PDF lookbook in one click.
            </p>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <a
              href="https://marrakech-collective-catalogue.vercel.app"
              target="_blank"
              rel="noreferrer"
              className="btn-secondary"
              style={{ textDecoration: 'none', borderColor: 'var(--gold)', color: 'var(--gold-light)' }}
            >
              <ExternalLink size={15} /> Website Catalogue
            </a>
            <button
              className="btn-secondary"
              onClick={() => {
                navigator.clipboard.writeText('https://marrakech-collective-catalogue.vercel.app');
                setCopiedUrl(true);
                setTimeout(() => setCopiedUrl(false), 1800);
              }}
            >
              {copiedUrl ? <Check size={15} color="#10b981" /> : <Copy size={15} />}
              {copiedUrl ? 'Link Copied!' : 'Copy Link'}
            </button>
            <button
              className="btn-secondary"
              onClick={() => onSelectMany(filtered.map((i) => i.id))}
            >
              <CheckSquare size={15} /> Select Shown ({filtered.length})
            </button>
            <button
              className="btn-primary"
              disabled={selectedItems.length === 0}
              onClick={() => setShowLookbookModal(true)}
            >
              <Printer size={15} /> Build PDF Lookbook ({selectedItems.length})
            </button>
          </div>
        </div>

        {/* Category Tabs */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 16 }}>
          <button
            onClick={() => onSelectCategory('All')}
            style={{
              padding: '7px 14px',
              borderRadius: 999,
              border: selectedCategory === 'All' ? '1px solid var(--gold)' : '1px solid var(--border-subtle)',
              background: selectedCategory === 'All' ? 'rgba(230,161,92,0.2)' : 'rgba(255,255,255,0.03)',
              color: selectedCategory === 'All' ? 'var(--gold-light)' : 'var(--text-secondary)',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            All Categories ({catalogue.length})
          </button>
          {ALL_CATEGORIES.map((cat) => {
            const count = categoryCounts[cat] || 0;
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                onClick={() => onSelectCategory(cat)}
                style={{
                  padding: '7px 13px',
                  borderRadius: 999,
                  border: active ? '1px solid var(--gold)' : '1px solid var(--border-subtle)',
                  background: active ? 'rgba(230,161,92,0.2)' : 'rgba(255,255,255,0.03)',
                  color: active ? 'var(--gold-light)' : 'var(--text-secondary)',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {cat} <span style={{ opacity: 0.72 }}>({count})</span>
              </button>
            );
          })}
        </div>

        {/* Search & Style Filters */}
        <div style={{ display: 'flex', gap: 10, marginTop: 14, flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: '1 1 280px' }}>
            <Search size={16} color="#94a3b8" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              className="input-dark"
              style={{ width: '100%', paddingLeft: 36 }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by craft name, Ref SKU (e.g. 9616), material (doum, zellige, brass)..."
            />
          </div>

          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <Filter size={14} color="#94a3b8" />
            {[
              { id: 'all', label: `All Cards (${catalogue.length})` },
              { id: 'editorial', label: 'Priced Editorial (87)' },
              { id: 'photo', label: 'Clean Lookbook Photos (64)' },
            ].map((sf) => (
              <button
                key={sf.id}
                onClick={() => setStyleFilter(sf.id)}
                className="btn-ghost"
                style={{
                  border: styleFilter === sf.id ? '1px solid var(--gold)' : '1px solid var(--border-subtle)',
                  color: styleFilter === sf.id ? 'var(--gold-light)' : 'var(--text-muted)',
                  background: styleFilter === sf.id ? 'rgba(230,161,92,0.12)' : 'transparent',
                }}
              >
                {sf.label}
              </button>
            ))}
          </div>

          {selectedItems.length > 0 && (
            <button className="btn-ghost" onClick={onClearSelection} style={{ color: '#fca5a5' }}>
              <Trash2 size={14} /> Clear ({selectedItems.length})
            </button>
          )}
        </div>
      </div>

      {/* Product Grid */}
      <div
        className="no-print"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
          gap: 16,
        }}
      >
        {filtered.map((item) => {
          const isSelected = selectedIds.has(item.id);
          return (
            <div
              key={item.id}
              className="glass-card"
              style={{
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                borderColor: isSelected ? 'var(--gold)' : undefined,
                boxShadow: isSelected ? '0 0 0 2px rgba(230, 161, 92, 0.45)' : undefined,
              }}
            >
              {/* Image Container */}
              <div
                style={{
                  position: 'relative',
                  aspectRatio: '3 / 4',
                  background: '#0b0f1a',
                  overflow: 'hidden',
                  cursor: 'pointer',
                }}
                onClick={() => openLightbox(item)}
              >
                <img
                  src={item.web_image}
                  alt={item.title_en}
                  loading="lazy"
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleSelect(item.id);
                  }}
                  style={{
                    position: 'absolute',
                    top: 10,
                    left: 10,
                    background: isSelected ? '#e6a15c' : 'rgba(7, 10, 18, 0.78)',
                    color: isSelected ? '#070a12' : '#f8fafc',
                    border: '1px solid rgba(230,161,92,0.55)',
                    borderRadius: 8,
                    padding: '5px 9px',
                    fontSize: '0.73rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  {isSelected ? <CheckSquare size={14} /> : <Square size={14} />}
                  {isSelected ? 'Selected' : 'Select'}
                </button>
                <span
                  className="badge badge-gold"
                  style={{
                    position: 'absolute',
                    top: 10,
                    right: 10,
                    background: 'rgba(7, 10, 18, 0.85)',
                  }}
                >
                  {item.card_number}
                </span>
              </div>

              {/* Metadata Body */}
              <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 6, flex: 1, justifyContent: 'space-between' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                    <span className="badge badge-sky" style={{ fontSize: '0.67rem' }}>{item.category}</span>
                    <span style={{ fontSize: '0.79rem', fontWeight: 800, color: 'var(--gold-light)' }}>
                      {item.price_display}
                    </span>
                  </div>
                  <h4 style={{ fontSize: '0.9rem', fontWeight: 700, lineHeight: 1.35 }}>
                    {item.title_en}
                  </h4>
                  {item.skus?.length > 0 && (
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 4 }}>
                      {item.skus.slice(0, 2).join(' · ')}
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 8, borderTop: '1px solid var(--border-subtle)' }}>
                  <span style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>
                    {item.has_ocr ? 'Editorial Priced Card' : 'Clean Lookbook Photo'}
                  </span>
                  <button className="btn-ghost" style={{ padding: '4px 8px', fontSize: '0.75rem' }} onClick={() => openLightbox(item)}>
                    <Eye size={13} /> Inspect
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Lightbox + Inline Editor Modal */}
      {lightboxItem && (
        <div className="modal-backdrop no-print" onClick={() => setLightboxItem(null)}>
          <div
            className="glass-card"
            style={{
              width: '100%',
              maxWidth: 960,
              maxHeight: '92vh',
              overflowY: 'auto',
              padding: 22,
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
              gap: 22,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ borderRadius: 12, overflow: 'hidden', background: '#070a12' }}>
              <img
                src={lightboxItem.web_image}
                alt={lightboxItem.title_en}
                style={{ width: '100%', height: 'auto', display: 'block' }}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <span className="badge badge-gold">{lightboxItem.card_number}</span>
                    <span className="badge badge-emerald">Made to Order</span>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button className="btn-ghost" onClick={() => setEditing(!editing)}>
                      <Edit3 size={15} /> {editing ? 'Cancel' : 'Edit'}
                    </button>
                    <button className="btn-ghost" onClick={() => setLightboxItem(null)}>
                      <X size={18} />
                    </button>
                  </div>
                </div>

                {!editing ? (
                  <>
                    <span className="badge badge-sky" style={{ marginBottom: 8 }}>{lightboxItem.category}</span>
                    <h3 className="font-editorial" style={{ fontSize: '1.6rem', fontWeight: 700, lineHeight: 1.2 }}>
                      {lightboxItem.title_en}
                    </h3>
                    <div style={{ fontSize: '0.82rem', color: 'var(--gold-light)', fontWeight: 600, marginTop: 4 }}>
                      {lightboxItem.title_fr}
                    </div>
                    <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#6ee7b7', marginTop: 12 }}>
                      {lightboxItem.price_display}
                    </div>
                    <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginTop: 10, lineHeight: 1.6 }}>
                      {lightboxItem.description}
                    </p>
                    {lightboxItem.skus?.length > 0 && (
                      <div style={{ marginTop: 12 }}>
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 700, marginBottom: 4 }}>SKU References</div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                          {lightboxItem.skus.map((s) => (
                            <span key={s} className="badge badge-muted">{s}</span>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <label style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Category</label>
                    <select
                      className="input-dark"
                      value={editForm.category}
                      onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                    >
                      {ALL_CATEGORIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                    <label style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>English Title</label>
                    <input
                      className="input-dark"
                      value={editForm.title_en}
                      onChange={(e) => setEditForm({ ...editForm, title_en: e.target.value })}
                    />
                    <label style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>French Title</label>
                    <input
                      className="input-dark"
                      value={editForm.title_fr}
                      onChange={(e) => setEditForm({ ...editForm, title_fr: e.target.value })}
                    />
                    <label style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Starting Price (EUR)</label>
                    <input
                      type="number"
                      className="input-dark"
                      value={editForm.min_price_eur}
                      onChange={(e) => setEditForm({ ...editForm, min_price_eur: e.target.value })}
                    />
                    <button className="btn-primary" onClick={handleSaveEdit} style={{ marginTop: 6 }}>
                      <Save size={15} /> Save Changes
                    </button>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', gap: 10, borderTop: '1px solid var(--border-subtle)', paddingTop: 14 }}>
                <button
                  className="btn-primary"
                  style={{ flex: 1 }}
                  onClick={() => onToggleSelect(lightboxItem.id)}
                >
                  {selectedIds.has(lightboxItem.id) ? (
                    <>
                      <CheckCircle2 size={15} /> In Client Lookbook
                    </>
                  ) : (
                    <>
                      <Sparkles size={15} /> Add to Client Lookbook
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Custom Client Lookbook / PDF Export Modal */}
      {showLookbookModal && (
        <div className="modal-backdrop no-print" onClick={() => setShowLookbookModal(false)}>
          <div
            className="glass-card"
            style={{ width: '100%', maxWidth: 860, maxHeight: '90vh', overflowY: 'auto', padding: 24 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div>
                <span className="badge badge-gold">CUSTOM B2B LOOKBOOK GENERATOR</span>
                <h3 className="font-editorial" style={{ fontSize: '1.55rem', fontWeight: 700, marginTop: 4 }}>
                  The Marrakech Collective — Curated Selection ({selectedItems.length} pieces)
                </h3>
              </div>
              <button className="btn-ghost" onClick={() => setShowLookbookModal(false)}>
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', gap: 10, marginBottom: 12, flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                type="text"
                className="input-dark"
                style={{ flex: '1 1 260px' }}
                value={lookbookClientName}
                onChange={(e) => setLookbookClientName(e.target.value)}
                placeholder="Prepared exclusively for (Client / Boutique Name)..."
              />
              {artisanProfile?.rib && (
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={includeBankOnPdf}
                    onChange={(e) => setIncludeBankOnPdf(e.target.checked)}
                  />
                  Include Bank Wire (RIB / SWIFT) on Proforma PDF
                </label>
              )}
              <button className="btn-primary" onClick={() => window.print()}>
                <Printer size={15} /> Print / Save as PDF Lookbook
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 12 }}>
              {selectedItems.map((it) => (
                <div key={it.id} className="glass-panel" style={{ overflow: 'hidden' }}>
                  <img src={it.web_image} alt={it.title_en} style={{ width: '100%', aspectRatio: '3/4', objectFit: 'cover', display: 'block' }} />
                  <div style={{ padding: 10 }}>
                    <div style={{ fontSize: '0.7rem', color: 'var(--gold-light)', fontWeight: 700 }}>{it.card_number} · {it.price_display}</div>
                    <div style={{ fontSize: '0.78rem', fontWeight: 700, marginTop: 2 }}>{it.title_en}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Printable Clean A4 Lookbook View (Visible ONLY when Printing / Saving PDF) */}
      <div className="print-only" style={{ padding: 20 }}>
        <div style={{ borderBottom: '2px solid #b45309', paddingBottom: 14, marginBottom: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div>
            <div style={{ fontSize: '0.8rem', letterSpacing: '0.16em', color: '#92400e', fontWeight: 700 }}>
              THE MARRAKECH COLLECTIVE · ARTISANAL HOME
            </div>
            <h1 className="font-editorial" style={{ fontSize: '2rem', color: '#111827', marginTop: 4 }}>
              Curated Moroccan Crafts Catalogue — {lookbookClientName}
            </h1>
            <div style={{ fontSize: '0.85rem', color: '#374151', marginTop: 4 }}>
              Sourced & Crafted to Order in Marrakech · <strong>Medium &amp; Bulk B2B Orders</strong> · Production 2–3+ Weeks
            </div>
          </div>
          <div style={{ textAlign: 'right', fontSize: '0.78rem', color: '#374151', lineHeight: 1.45 }}>
            <div style={{ fontWeight: 700, color: '#111827' }}>{artisanProfile?.legal_name || 'AUTO-ENTREPRENEUR : HASSAN TIGUIDDA'}</div>
            <div>{artisanProfile?.address || 'Les portes de Marrakech Zone 16 imm 118 app 03, Marrakech'}</div>
            <div>ICE : {artisanProfile?.ice || '1161674000043'}</div>
            <div>Tel / WhatsApp : {artisanProfile?.whatsapp || '+212 632 155 430'}</div>
            <div>Email : {artisanProfile?.email || 'tiguidda76@gmail.com'}</div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 18 }}>
          {(selectedItems.length > 0 ? selectedItems : filtered.slice(0, 12)).map((it) => (
            <div key={it.id} className="print-card" style={{ borderRadius: 10, overflow: 'hidden', padding: 10 }}>
              <img src={it.web_image} alt={it.title_en} style={{ width: '100%', maxHeight: 380, objectFit: 'contain', display: 'block', margin: '0 auto' }} />
              <div style={{ marginTop: 8 }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#92400e' }}>
                  {it.category} · {it.card_number} · {it.price_display}
                </div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#111827' }}>{it.title_en}</div>
                {it.skus?.length > 0 && (
                  <div style={{ fontSize: '0.75rem', color: '#4b5563' }}>{it.skus.join(' | ')}</div>
                )}
              </div>
            </div>
          ))}
        </div>

        <div style={{ marginTop: 22, paddingTop: 12, borderTop: '1px solid #d1d5db', fontSize: '0.76rem', color: '#4b5563', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <strong>{artisanProfile?.legal_name || 'AUTO-ENTREPRENEUR : HASSAN TIGUIDDA'}</strong> — ICE : {artisanProfile?.ice || '1161674000043'}<br />
            {artisanProfile?.tax_note || "Montant en dirhams exonéré de la TVA (Art 91 - II - 1° du Code Général des Impôts)"}
          </div>
          {includeBankOnPdf && artisanProfile?.rib && (
            <div style={{ textAlign: 'right' }}>
              <strong>Wire Transfer / Virement Bancaire:</strong><br />
              RIB: {artisanProfile.rib} {artisanProfile.swift ? `· SWIFT: ${artisanProfile.swift}` : ''}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
