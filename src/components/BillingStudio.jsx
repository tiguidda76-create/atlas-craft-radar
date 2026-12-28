import React, { useState, useEffect, useMemo } from 'react';
import {
  FileText, Plus, Printer, Trash2, CheckCircle2, Clock, Euro,
  Package, X, Building2, Truck, Calculator
} from 'lucide-react';

const DOC_TYPES = ['Facture Proforma', 'Devis (Quote)', 'Facture Définitive'];
const STATUSES = ['Draft', 'Sent', 'Deposit Paid', 'Paid'];

const EU_SHIP_ZONES = [
  { id: 'zone1', label: 'France / Spain / Portugal', airBase: 34, airPerKg: 5.5, roadBase: 25, roadPerKg: 2.2, daysAir: '3–5 days', daysRoad: '6–9 days' },
  { id: 'zone2', label: 'Belgium / Netherlands / Germany / Italy', airBase: 38, airPerKg: 6.2, roadBase: 32, roadPerKg: 2.8, daysAir: '4–6 days', daysRoad: '7–11 days' },
  { id: 'zone3', label: 'UK / Switzerland (Non-EU Customs)', airBase: 44, airPerKg: 7.0, roadBase: 42, roadPerKg: 3.4, daysAir: '4–6 days', daysRoad: '8–12 days' },
  { id: 'zone4', label: 'Denmark / Sweden / Nordics', airBase: 46, airPerKg: 7.4, roadBase: 45, roadPerKg: 3.6, daysAir: '5–7 days', daysRoad: '9–14 days' },
];

export default function BillingStudio({
  apiBase,
  backendOnline,
  catalogue,
  prospects,
  artisanProfile,
  invoices: propInvoices,
  setInvoices: propSetInvoices,
  draftPrefill,
  onClearDraftPrefill,
}) {
  const [localInvoices, setLocalInvoices] = useState(() => {
    try {
      const saved = localStorage.getItem('atlas_craft_invoices_v1');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });
  const invoices = propInvoices !== undefined ? propInvoices : localInvoices;
  const setInvoices = propSetInvoices || setLocalInvoices;

  const [showBuilder, setShowBuilder] = useState(false);
  const [activeDoc, setActiveDoc] = useState(null);
  const [shipZone, setShipZone] = useState('zone1');
  const [shipMode, setShipMode] = useState('air'); // 'air' | 'road'
  const [shipWeight, setShipWeight] = useState(8);
  const [goodsValue, setGoodsValue] = useState(280);
  const [retailMultiplier, setRetailMultiplier] = useState(2.8);

  const [form, setForm] = useState({
    doc_type: 'Facture Proforma',
    client_name: '',
    client_country: 'France',
    client_address: '',
    client_email: '',
    currency: 'EUR',
    shipping_cost: 45,
    discount: 0,
    due_date: '',
    include_bank: true,
    notes: 'Made to order in Marrakech with partner artisans · Typical production 2–3+ weeks (excluding transit) · Export shipping quoted per order.',
    items: [
      { ref: 'Ref. 9616-S1', description: 'Handmade Artisanal Doum Fringe Pendant Lamp (Large)', qty: 4, unit_price: 45 },
    ],
  });

  const loadInvoices = async () => {
    if (!backendOnline) return;
    try {
      const resp = await fetch(`${apiBase}/api/invoices`);
      if (resp.ok) {
        const data = await resp.json();
        setInvoices(data.items || []);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    try {
      localStorage.setItem('atlas_craft_invoices_v1', JSON.stringify(invoices));
    } catch {}
  }, [invoices]);

  useEffect(() => {
    loadInvoices();
  }, [backendOnline]);

  useEffect(() => {
    if (!draftPrefill) return;
    setForm((prev) => ({
      ...prev,
      doc_type: 'Facture Proforma',
      client_name: draftPrefill.client_name || prev.client_name,
      client_country: draftPrefill.client_country || 'Europe',
      client_address: draftPrefill.client_country || '',
      items:
        Array.isArray(draftPrefill.items) && draftPrefill.items.length > 0
          ? draftPrefill.items
          : prev.items,
      notes: draftPrefill.notes || prev.notes,
    }));
    setShowBuilder(true);
    if (onClearDraftPrefill) onClearDraftPrefill();
  }, [draftPrefill]);

  const shipCalc = useMemo(() => {
    const z = EU_SHIP_ZONES.find((x) => x.id === shipZone) || EU_SHIP_ZONES[0];
    const kg = Math.max(1, Number(shipWeight) || 1);
    const goods = Math.max(0, Number(goodsValue) || 0);
    const estShip = Math.round(
      shipMode === 'air' ? z.airBase + kg * z.airPerKg : z.roadBase + kg * z.roadPerKg
    );
    const landed = goods + estShip;
    const retailRev = Math.round(goods * (Number(retailMultiplier) || 2.8));
    const boutiqueProfit = Math.max(0, retailRev - landed);
    return {
      zone: z,
      estShip,
      landed,
      retailRev,
      boutiqueProfit,
      days: shipMode === 'air' ? z.daysAir : z.daysRoad,
    };
  }, [shipZone, shipMode, shipWeight, goodsValue, retailMultiplier]);

  const stats = useMemo(() => {
    const total = invoices.reduce((s, i) => s + (Number(i.total_amount) || 0), 0);
    const paid = invoices.filter((i) => i.status === 'Paid').reduce((s, i) => s + (Number(i.total_amount) || 0), 0);
    const pending = invoices.filter((i) => i.status === 'Sent' || i.status === 'Deposit Paid').reduce((s, i) => s + (Number(i.total_amount) || 0), 0);
    return { total, paid, pending, count: invoices.length };
  }, [invoices]);

  const formSubtotal = form.items.reduce((s, it) => s + (Number(it.qty) || 0) * (Number(it.unit_price) || 0), 0);
  const formTotal = Math.max(0, formSubtotal + (Number(form.shipping_cost) || 0) - (Number(form.discount) || 0));

  const addCatalogueItemToInvoice = (cardId) => {
    const card = catalogue.find((c) => c.id === cardId);
    if (!card) return;
    setForm((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          ref: card.skus?.[0] || card.card_number,
          description: card.title_en,
          qty: 2,
          unit_price: card.min_price_eur || 25,
        },
      ],
    }));
  };

  const updateLine = (idx, field, value) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((it, i) => (i === idx ? { ...it, [field]: value } : it)),
    }));
  };

  const removeLine = (idx) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== idx),
    }));
  };

  const handleSaveInvoice = async (e) => {
    e.preventDefault();
    if (!form.client_name.trim()) return;
    if (backendOnline) {
      const resp = await fetch(`${apiBase}/api/invoices`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (resp.ok) {
        const data = await resp.json();
        await loadInvoices();
        setShowBuilder(false);
        setActiveDoc(data.item);
        return;
      }
    }
    const localDoc = {
      ...form,
      id: `local-inv-${Date.now()}`,
      invoice_number: `PRO-${new Date().getFullYear()}-${String(invoices.length + 1).padStart(3, '0')}`,
      total_amount: formTotal,
      status: 'Draft',
      issue_date: new Date().toISOString().slice(0, 10),
    };
    setInvoices((prev) => [localDoc, ...prev]);
    setShowBuilder(false);
    setActiveDoc(localDoc);
  };

  const handleStatusChange = async (id, status) => {
    setInvoices((prev) => prev.map((i) => (i.id === id ? { ...i, status } : i)));
    if (backendOnline) {
      await fetch(`${apiBase}/api/invoices/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
    }
  };

  const handleDelete = async (id) => {
    setInvoices((prev) => prev.filter((i) => i.id !== id));
    if (activeDoc?.id === id) setActiveDoc(null);
    if (backendOnline) {
      await fetch(`${apiBase}/api/invoices/${id}`, { method: 'DELETE' });
    }
  };

  const prefillProspect = (prospectId) => {
    const p = prospects.find((x) => x.id === prospectId);
    if (!p) return;
    setForm((prev) => ({
      ...prev,
      client_name: p.name,
      client_country: p.country,
      client_address: `${p.city || ''}${p.city ? ', ' : ''}${p.country}`,
      client_email: p.email || '',
    }));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Header + Official Auto-Entrepreneur Strip */}
      <div className="glass-card no-print" style={{ padding: 22 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
              <span className="badge badge-gold">BILLING & FACTURATION</span>
              <span className="badge badge-emerald">AUTO-ENTREPRENEUR · ICE 1161674000043</span>
              <span className="badge badge-sky">EXONÉRÉ TVA (ART 91-II-1° CGI)</span>
            </div>
            <h2 className="font-editorial" style={{ fontSize: '1.75rem', fontWeight: 700 }}>
              Devis, Factures Proforma & Facturation Export
            </h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginTop: 2 }}>
              Create legal Moroccan Auto-Entrepreneur quotes and export invoices in EUR or MAD with one-click PDF printing & wire transfer details.
            </p>
          </div>
          <button className="btn-primary" onClick={() => setShowBuilder(true)}>
            <Plus size={16} /> New Quote / Invoice
          </button>
        </div>

        {/* Billing KPI Strip */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12, marginTop: 18 }}>
          {[
            { label: 'Total Invoiced', val: `€${stats.total.toFixed(2)}`, sub: `${stats.count} documents`, icon: FileText, color: '#e6a15c' },
            { label: 'Collected (Paid)', val: `€${stats.paid.toFixed(2)}`, sub: 'Confirmed wire / payment', icon: CheckCircle2, color: '#10b981' },
            { label: 'Awaiting Payment', val: `€${stats.pending.toFixed(2)}`, sub: 'Sent & Deposit Paid', icon: Clock, color: '#38bdf8' },
            { label: 'Tax Regime', val: '0% TVA', sub: 'Art 91-II-1° CGI Morocco', icon: Building2, color: '#c084fc' },
          ].map((k) => {
            const Icon = k.icon;
            return (
              <div key={k.label} className="glass-panel" style={{ padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>{k.label}</span>
                  <Icon size={15} color={k.color} />
                </div>
                <div style={{ fontSize: '1.35rem', fontWeight: 800 }}>{k.val}</div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 3 }}>{k.sub}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Morocco -> Europe Shipping & Boutique Margin Calculator */}
      <div className="glass-card no-print" style={{ padding: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Truck size={17} color="var(--gold)" />
              <h3 style={{ fontSize: '1.02rem', fontWeight: 800 }}>
                Morocco → Europe Shipping &amp; Boutique Profit Calculator
              </h3>
              <span className="badge badge-sky">CLOSING TOOL</span>
            </div>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>
              Instantly quote door-to-door EUR delivery from Marrakech and show buyers their retail profit margin.
            </p>
          </div>
          <button
            className="btn-secondary"
            style={{ fontSize: '0.78rem', borderColor: 'var(--gold)', color: 'var(--gold-light)' }}
            onClick={() => {
              setForm((prev) => ({
                ...prev,
                shipping_cost: shipCalc.estShip,
                client_country: shipCalc.zone.label.split('/')[0].trim(),
                notes: `Made to order in Marrakech (typically 2–3+ weeks production) · ${shipMode === 'air' ? 'DHL/FedEx Express Air' : 'Morocco–EU Road Groupage'} (transit est. ${shipCalc.days}).`,
              }));
              setShowBuilder(true);
            }}
          >
            <Calculator size={14} /> Apply €{shipCalc.estShip} Shipping to New Proforma
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
          <div>
            <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>European Zone</label>
            <select className="input-dark" style={{ width: '100%' }} value={shipZone} onChange={(e) => setShipZone(e.target.value)}>
              {EU_SHIP_ZONES.map((z) => (
                <option key={z.id} value={z.id}>{z.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Transport Method</label>
            <select className="input-dark" style={{ width: '100%' }} value={shipMode} onChange={(e) => setShipMode(e.target.value)}>
              <option value="air">DHL / FedEx Air Express</option>
              <option value="road">Road Groupage (Best 15kg+)</option>
            </select>
          </div>
          <div>
            <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Est. Box Weight (kg)</label>
            <input type="number" min="1" max="500" className="input-dark" style={{ width: '100%' }} value={shipWeight} onChange={(e) => setShipWeight(e.target.value)} />
          </div>
          <div>
            <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Order Goods Value (€)</label>
            <input type="number" min="20" className="input-dark" style={{ width: '100%' }} value={goodsValue} onChange={(e) => setGoodsValue(e.target.value)} />
          </div>
          <div>
            <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>EU Retail Markup</label>
            <select className="input-dark" style={{ width: '100%' }} value={retailMultiplier} onChange={(e) => setRetailMultiplier(Number(e.target.value))}>
              <option value={2.5}>2.5× (Concept Store)</option>
              <option value={2.8}>2.8× (Standard EU Boutique)</option>
              <option value={3.2}>3.2× (Luxury / Interior Design)</option>
            </select>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 10, marginTop: 14 }}>
          <div className="glass-panel" style={{ padding: 12 }}>
            <div style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>Est. Shipping ({shipCalc.days})</div>
            <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#38bdf8' }}>€{shipCalc.estShip}</div>
          </div>
          <div className="glass-panel" style={{ padding: 12 }}>
            <div style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>Total Landed Cost (Buyer Pays)</div>
            <div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--gold-light)' }}>€{shipCalc.landed}</div>
          </div>
          <div className="glass-panel" style={{ padding: 12 }}>
            <div style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>Buyer Retail Revenue ({retailMultiplier}×)</div>
            <div style={{ fontSize: '1.25rem', fontWeight: 800 }}>€{shipCalc.retailRev}</div>
          </div>
          <div className="glass-panel" style={{ padding: 12, borderColor: 'rgba(16,185,129,0.4)' }}>
            <div style={{ fontSize: '0.71rem', color: '#6ee7b7' }}>Buyer Net Profit After Shipping</div>
            <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#10b981' }}>+€{shipCalc.boutiqueProfit}</div>
          </div>
        </div>
      </div>

      {/* Invoices Table */}
      <div className="glass-card no-print" style={{ overflowX: 'auto' }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>Ref #</th>
              <th>Type</th>
              <th>Client</th>
              <th>Date</th>
              <th>Total</th>
              <th>Status</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {invoices.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', padding: 34, color: 'var(--text-muted)' }}>
                  No quotes or invoices yet. Click <strong>+ New Quote / Invoice</strong> to generate your first Facture Proforma for a European client.
                </td>
              </tr>
            ) : (
              invoices.map((inv) => (
                <tr key={inv.id}>
                  <td style={{ fontWeight: 700, color: 'var(--gold-light)' }}>{inv.invoice_number}</td>
                  <td><span className="badge badge-sky">{inv.doc_type}</span></td>
                  <td>
                    <div style={{ fontWeight: 700 }}>{inv.client_name}</div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{inv.client_country}</div>
                  </td>
                  <td>{inv.issue_date}</td>
                  <td style={{ fontWeight: 800 }}>
                    {inv.currency === 'EUR' ? `€${Number(inv.total_amount).toFixed(2)}` : `${Number(inv.total_amount).toFixed(2)} MAD`}
                  </td>
                  <td>
                    <select
                      className="input-dark"
                      style={{ padding: '4px 8px', fontSize: '0.77rem' }}
                      value={inv.status}
                      onChange={(e) => handleStatusChange(inv.id, e.target.value)}
                    >
                      {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <button
                      className="btn-primary"
                      style={{ padding: '5px 10px', fontSize: '0.75rem', marginRight: 6 }}
                      onClick={() => setActiveDoc(inv)}
                    >
                      <Printer size={13} /> Preview / PDF
                    </button>
                    <button className="btn-ghost" style={{ color: '#fca5a5', padding: '5px 7px' }} onClick={() => handleDelete(inv.id)}>
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Create Invoice / Quote Modal */}
      {showBuilder && (
        <div className="modal-backdrop no-print" onClick={() => setShowBuilder(false)}>
          <div
            className="glass-card"
            style={{ width: '100%', maxWidth: 820, maxHeight: '92vh', overflowY: 'auto', padding: 24 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 800 }}>Create Quote / Facture Proforma</h3>
              <button className="btn-ghost" onClick={() => setShowBuilder(false)}><X size={18} /></button>
            </div>

            <form onSubmit={handleSaveInvoice} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
                <select className="input-dark" value={form.doc_type} onChange={(e) => setForm({ ...form, doc_type: e.target.value })}>
                  {DOC_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <select className="input-dark" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>
                  <option value="EUR">Currency: EUR (€)</option>
                  <option value="MAD">Currency: MAD (DH)</option>
                </select>
                <select className="input-dark" defaultValue="" onChange={(e) => prefillProspect(e.target.value)}>
                  <option value="">Prefill from EU Prospects...</option>
                  {prospects.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} ({p.country})</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr 1fr', gap: 10 }}>
                <input required className="input-dark" placeholder="Client / Boutique Name *" value={form.client_name} onChange={(e) => setForm({ ...form, client_name: e.target.value })} />
                <input className="input-dark" placeholder="Country" value={form.client_country} onChange={(e) => setForm({ ...form, client_country: e.target.value })} />
                <input className="input-dark" placeholder="Client Email" value={form.client_email} onChange={(e) => setForm({ ...form, client_email: e.target.value })} />
              </div>

              {/* Add from 151 Craft Catalogue */}
              <div className="glass-panel" style={{ padding: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, gap: 10, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--gold-light)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Package size={14} /> Line Items (Pick from your {catalogue.length} reference cards)
                  </span>
                  <select className="input-dark" style={{ maxWidth: 320, padding: '5px 8px', fontSize: '0.78rem' }} defaultValue="" onChange={(e) => { addCatalogueItemToInvoice(e.target.value); e.target.value = ''; }}>
                    <option value="">+ Add Craft from Catalogue...</option>
                    {catalogue.map((c) => (
                      <option key={c.id} value={c.id}>{c.card_number} — {c.title_en} ({c.price_display})</option>
                    ))}
                  </select>
                </div>

                {form.items.map((it, idx) => (
                  <div key={idx} style={{ display: 'grid', gridTemplateColumns: '110px 1fr 70px 95px 32px', gap: 8, marginBottom: 7 }}>
                    <input className="input-dark" placeholder="Ref" value={it.ref} onChange={(e) => updateLine(idx, 'ref', e.target.value)} />
                    <input className="input-dark" placeholder="Description" value={it.description} onChange={(e) => updateLine(idx, 'description', e.target.value)} />
                    <input type="number" min="1" className="input-dark" value={it.qty} onChange={(e) => updateLine(idx, 'qty', Number(e.target.value))} />
                    <input type="number" step="0.5" className="input-dark" value={it.unit_price} onChange={(e) => updateLine(idx, 'unit_price', Number(e.target.value))} />
                    <button type="button" className="btn-ghost" style={{ color: '#fca5a5', padding: 4 }} onClick={() => removeLine(idx)}><Trash2 size={14} /></button>
                  </div>
                ))}

                <button
                  type="button"
                  className="btn-ghost"
                  style={{ fontSize: '0.78rem', color: 'var(--gold-light)' }}
                  onClick={() => setForm((p) => ({ ...p, items: [...p.items, { ref: '', description: '', qty: 1, unit_price: 20 }] }))}
                >
                  + Add Custom Line
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
                <div>
                  <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Shipping ({form.currency})</label>
                  <input type="number" className="input-dark" style={{ width: '100%', marginTop: 4 }} value={form.shipping_cost} onChange={(e) => setForm({ ...form, shipping_cost: Number(e.target.value) })} />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Discount ({form.currency})</label>
                  <input type="number" className="input-dark" style={{ width: '100%', marginTop: 4 }} value={form.discount} onChange={(e) => setForm({ ...form, discount: Number(e.target.value) })} />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Net Total (Exonéré TVA)</div>
                  <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#6ee7b7' }}>
                    {form.currency === 'EUR' ? `€${formTotal.toFixed(2)}` : `${formTotal.toFixed(2)} MAD`}
                  </div>
                </div>
              </div>

              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                <input type="checkbox" checked={form.include_bank} onChange={(e) => setForm({ ...form, include_bank: e.target.checked })} />
                Include Wire Transfer Details (RIB / SWIFT from local profile) on Legal PDF
              </label>

              <button type="submit" className="btn-primary">
                <FileText size={15} /> Save & Preview Legal PDF
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Printable Legal Document Preview Modal */}
      {activeDoc && (
        <div className="modal-backdrop no-print" onClick={() => setActiveDoc(null)}>
          <div
            className="glass-card"
            style={{ width: '100%', maxWidth: 820, maxHeight: '92vh', overflowY: 'auto', padding: 24 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <span className="badge badge-gold">{activeDoc.doc_type} · {activeDoc.invoice_number}</span>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn-primary" onClick={() => window.print()}>
                  <Printer size={15} /> Print / Save Legal PDF
                </button>
                <button className="btn-ghost" onClick={() => setActiveDoc(null)}><X size={18} /></button>
              </div>
            </div>

            {/* Paper Preview */}
            <div style={{ background: '#ffffff', color: '#111827', borderRadius: 12, padding: 30 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '2px solid #b45309', paddingBottom: 14, marginBottom: 18 }}>
                <div>
                  <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#92400e', letterSpacing: '0.12em' }}>THE MARRAKECH COLLECTIVE</div>
                  <div style={{ fontSize: '1.1rem', fontWeight: 800, marginTop: 4 }}>{artisanProfile?.legal_name || 'AUTO-ENTREPRENEUR : HASSAN TIGUIDDA'}</div>
                  <div style={{ fontSize: '0.8rem', color: '#374151' }}>{artisanProfile?.address || 'Les portes de Marrakech Zone 16 imm 118 app 03, Marrakech'}</div>
                  <div style={{ fontSize: '0.8rem', color: '#374151' }}>ICE : {artisanProfile?.ice || '1161674000043'}</div>
                  <div style={{ fontSize: '0.8rem', color: '#374151' }}>Tel : {artisanProfile?.whatsapp || '+212 632 155 430'} · Email : {artisanProfile?.email || 'tiguidda76@gmail.com'}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#92400e' }}>{activeDoc.doc_type}</div>
                  <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>N° {activeDoc.invoice_number}</div>
                  <div style={{ fontSize: '0.8rem', color: '#4b5563' }}>Date: {activeDoc.issue_date}</div>
                </div>
              </div>

              <div style={{ marginBottom: 18, padding: 12, background: '#f9fafb', borderRadius: 8 }}>
                <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#6b7280', textTransform: 'uppercase' }}>Bill To / Client</div>
                <div style={{ fontWeight: 800, fontSize: '0.95rem' }}>{activeDoc.client_name}</div>
                <div style={{ fontSize: '0.82rem', color: '#374151' }}>{activeDoc.client_address || activeDoc.client_country}</div>
                {activeDoc.client_email && <div style={{ fontSize: '0.8rem', color: '#4b5563' }}>{activeDoc.client_email}</div>}
              </div>

              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem', marginBottom: 16 }}>
                <thead>
                  <tr style={{ background: '#f3f4f6', textAlign: 'left' }}>
                    <th style={{ padding: 8 }}>Ref</th>
                    <th style={{ padding: 8 }}>Article</th>
                    <th style={{ padding: 8 }}>Qty</th>
                    <th style={{ padding: 8 }}>Unit</th>
                    <th style={{ padding: 8, textAlign: 'right' }}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {(activeDoc.items || []).map((it, idx) => (
                    <tr key={idx} style={{ borderBottom: '1px solid #e5e7eb' }}>
                      <td style={{ padding: 8 }}>{it.ref}</td>
                      <td style={{ padding: 8, fontWeight: 600 }}>{it.description}</td>
                      <td style={{ padding: 8 }}>{it.qty}</td>
                      <td style={{ padding: 8 }}>{Number(it.unit_price).toFixed(2)} {activeDoc.currency}</td>
                      <td style={{ padding: 8, textAlign: 'right', fontWeight: 700 }}>{(it.qty * it.unit_price).toFixed(2)} {activeDoc.currency}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <div style={{ width: 250, fontSize: '0.85rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}>
                    <span>Shipping:</span>
                    <strong>{Number(activeDoc.shipping_cost || 0).toFixed(2)} {activeDoc.currency}</strong>
                  </div>
                  {Number(activeDoc.discount || 0) > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', color: '#059669' }}>
                      <span>Discount:</span>
                      <strong>-{Number(activeDoc.discount).toFixed(2)} {activeDoc.currency}</strong>
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderTop: '2px solid #111827', fontSize: '1.05rem', fontWeight: 800 }}>
                    <span>TOTAL NET:</span>
                    <span>{Number(activeDoc.total_amount).toFixed(2)} {activeDoc.currency}</span>
                  </div>
                </div>
              </div>

              <div style={{ marginTop: 18, paddingTop: 12, borderTop: '1px solid #d1d5db', fontSize: '0.76rem', color: '#4b5563' }}>
                <div><strong>Exonération TVA :</strong> {artisanProfile?.tax_note || "Montant en dirhams exonéré de la TVA (Art 91 - II - 1° du Code Général des Impôts)"}</div>
                {activeDoc.include_bank && artisanProfile?.rib && (
                  <div style={{ marginTop: 6 }}>
                    <strong>Coordonnées Bancaires (Virement) :</strong> RIB : {artisanProfile.rib} · Code SWIFT : {artisanProfile.swift || 'BCMAMAMC'}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Dedicated Print-Only Legal Invoice Sheet */}
      {activeDoc && (
        <div id="printable-legal-doc" className="print-only" style={{ padding: 28, background: '#ffffff', color: '#111827' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '2px solid #b45309', paddingBottom: 14, marginBottom: 20 }}>
            <div>
              <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#92400e', letterSpacing: '0.14em' }}>THE MARRAKECH COLLECTIVE</div>
              <div style={{ fontSize: '1.15rem', fontWeight: 800, marginTop: 4 }}>{artisanProfile?.legal_name || 'AUTO-ENTREPRENEUR : HASSAN TIGUIDDA'}</div>
              <div style={{ fontSize: '0.82rem' }}>{artisanProfile?.address || 'Les portes de Marrakech Zone 16 imm 118 app 03, Marrakech'}</div>
              <div style={{ fontSize: '0.82rem' }}>ICE : {artisanProfile?.ice || '1161674000043'}</div>
              <div style={{ fontSize: '0.82rem' }}>Tel : {artisanProfile?.whatsapp || '+212 632 155 430'} · Email : {artisanProfile?.email || 'tiguidda76@gmail.com'}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#92400e' }}>{activeDoc.doc_type}</div>
              <div style={{ fontWeight: 700 }}>N° {activeDoc.invoice_number}</div>
              <div style={{ fontSize: '0.82rem' }}>Date : {activeDoc.issue_date}</div>
            </div>
          </div>
          <div style={{ marginBottom: 18 }}>
            <strong>Client :</strong> {activeDoc.client_name} ({activeDoc.client_address || activeDoc.client_country})
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem', marginBottom: 18 }}>
            <thead>
              <tr style={{ background: '#f3f4f6', textAlign: 'left' }}>
                <th style={{ padding: 8, border: '1px solid #d1d5db' }}>Ref</th>
                <th style={{ padding: 8, border: '1px solid #d1d5db' }}>Description</th>
                <th style={{ padding: 8, border: '1px solid #d1d5db' }}>Qty</th>
                <th style={{ padding: 8, border: '1px solid #d1d5db' }}>Unit</th>
                <th style={{ padding: 8, border: '1px solid #d1d5db', textAlign: 'right' }}>Total</th>
              </tr>
            </thead>
            <tbody>
              {(activeDoc.items || []).map((it, idx) => (
                <tr key={idx}>
                  <td style={{ padding: 8, border: '1px solid #e5e7eb' }}>{it.ref}</td>
                  <td style={{ padding: 8, border: '1px solid #e5e7eb' }}>{it.description}</td>
                  <td style={{ padding: 8, border: '1px solid #e5e7eb' }}>{it.qty}</td>
                  <td style={{ padding: 8, border: '1px solid #e5e7eb' }}>{Number(it.unit_price).toFixed(2)} {activeDoc.currency}</td>
                  <td style={{ padding: 8, border: '1px solid #e5e7eb', textAlign: 'right' }}>{(it.qty * it.unit_price).toFixed(2)} {activeDoc.currency}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ textAlign: 'right', fontSize: '1.1rem', fontWeight: 800, marginBottom: 20 }}>
            TOTAL NET (Exonéré TVA) : {Number(activeDoc.total_amount).toFixed(2)} {activeDoc.currency}
          </div>
          <div style={{ borderTop: '1px solid #9ca3af', paddingTop: 12, fontSize: '0.78rem' }}>
            <div>{artisanProfile?.tax_note || "Montant en dirhams exonéré de la TVA (Art 91 - II - 1° du Code Général des Impôts)"}</div>
            {activeDoc.include_bank && artisanProfile?.rib && (
              <div style={{ marginTop: 4 }}><strong>RIB :</strong> {artisanProfile.rib} · <strong>Code SWIFT :</strong> {artisanProfile.swift || 'BCMAMAMC'}</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
