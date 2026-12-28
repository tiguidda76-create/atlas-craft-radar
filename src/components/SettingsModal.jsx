import React, { useState } from 'react';
import { X, KeyRound, ExternalLink, CheckCircle2, ShieldCheck, Save } from 'lucide-react';

export default function SettingsModal({
  apiBase,
  backendOnline,
  artisanProfile,
  googlePlacesConfigured,
  onClose,
  onUpdateProfile,
  onSaved,
}) {
  const [apiKey, setApiKey] = useState('');
  const [legalName, setLegalName] = useState(artisanProfile?.legal_name || 'AUTO-ENTREPRENEUR : HASSAN TIGUIDDA');
  const [address, setAddress] = useState(artisanProfile?.address || 'Les portes de Marrakech Zone 16 imm 118 app 03, Marrakech');
  const [ice, setIce] = useState(artisanProfile?.ice || '1161674000043');
  const [whatsapp, setWhatsapp] = useState(artisanProfile?.whatsapp || '+212 632 155 430');
  const [email, setEmail] = useState(artisanProfile?.email || 'tiguidda76@gmail.com');
  const [instagram, setInstagram] = useState(artisanProfile?.instagram || '');
  const [rib, setRib] = useState(artisanProfile?.rib || '');
  const [swift, setSwift] = useState(artisanProfile?.swift || '');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMsg('');
    const profilePatch = {
      legal_name: legalName,
      address,
      ice,
      whatsapp,
      email,
      instagram,
      rib,
      swift,
    };
    try {
      if (onUpdateProfile) onUpdateProfile(profilePatch);
      if (backendOnline) {
        const resp = await fetch(`${apiBase}/api/config/api-key`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            google_maps_api_key: apiKey || null,
            artisan_legal_name: legalName,
            artisan_address: address,
            artisan_ice: ice,
            artisan_whatsapp: whatsapp,
            artisan_email: email,
            artisan_instagram: instagram,
            artisan_rib: rib,
            artisan_swift: swift,
          }),
        });
        if (!resp.ok) throw new Error('Could not save settings to local backend');
        setMsg('Saved locally to backend/.env! Live Places Radar is ready.');
        onSaved();
      } else {
        setMsg(
          apiKey
            ? 'Artisan profile saved! Note: on Vercel Cloud, update GOOGLE_MAPS_API_KEY in Vercel Environment Variables & GitHub Secrets.'
            : 'Artisan profile saved cleanly to your browser!'
        );
      }
    } catch (err) {
      setMsg(`Error: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="glass-card"
        style={{ width: '100%', maxWidth: 620, maxHeight: '92vh', overflowY: 'auto', padding: 24 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <KeyRound size={20} color="#e6a15c" />
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800 }}>API Keys & Marrakech Artisan Profile</h3>
          </div>
          <button className="btn-ghost" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {/* Google Places API Key Setup Guide */}
        <div
          className="glass-panel"
          style={{ padding: 15, marginBottom: 18, borderColor: 'rgba(56, 189, 248, 0.28)' }}
        >
          <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#7dd3fc', marginBottom: 6 }}>
            How to Get Your Google Places API (New) Key
          </div>
          <ol style={{ paddingLeft: 18, fontSize: '0.81rem', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: 5 }}>
            <li>
              <strong>Fast Prototyping (No Billing Card):</strong> Open{' '}
              <a
                href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentskills_v1"
                target="_blank"
                rel="noreferrer"
                style={{ color: '#e6a15c' }}
              >
                Maps Demo Key <ExternalLink size={11} style={{ display: 'inline' }} />
              </a>
              , sign in with Google, accept Demo Terms, and copy your key.
            </li>
            <li>
              <strong>Production Scale (1,000s of Scans):</strong> Create a key in{' '}
              <a
                href="https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentskills_v1"
                target="_blank"
                rel="noreferrer"
                style={{ color: '#e6a15c' }}
              >
                Google Cloud Console <ExternalLink size={11} style={{ display: 'inline' }} />
              </a>
              , enable <strong>Places API (New)</strong>, and restrict your key via{' '}
              <a
                href="https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentskills_v1"
                target="_blank"
                rel="noreferrer"
                style={{ color: '#7dd3fc' }}
              >
                API Key Restrictions
              </a>
              .
            </li>
          </ol>
        </div>

        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <label style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', fontWeight: 600, marginBottom: 5 }}>
              <span>GOOGLE_MAPS_API_KEY</span>
              {googlePlacesConfigured && (
                <span style={{ color: '#10b981', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <CheckCircle2 size={13} /> Configured
                </span>
              )}
            </label>
            <input
              type="password"
              className="input-dark"
              style={{ width: '100%' }}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={googlePlacesConfigured ? 'Enter new key to replace existing key...' : 'Paste AIza... key here'}
            />
          </div>

          <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 12, marginTop: 4 }}>
            <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--gold-light)', marginBottom: 10 }}>
              The Marrakech Collective — Official Auto-Entrepreneur & Payment Profile
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <label style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Legal Entity Name</label>
                <input type="text" className="input-dark" style={{ width: '100%', marginTop: 4 }} value={legalName} onChange={(e) => setLegalName(e.target.value)} />
              </div>
              <div>
                <label style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>ICE Number</label>
                <input type="text" className="input-dark" style={{ width: '100%', marginTop: 4 }} value={ice} onChange={(e) => setIce(e.target.value)} />
              </div>
            </div>
            <div style={{ marginTop: 10 }}>
              <label style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Marrakech Business Address</label>
              <input type="text" className="input-dark" style={{ width: '100%', marginTop: 4 }} value={address} onChange={(e) => setAddress(e.target.value)} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 10 }}>
              <div>
                <label style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>WhatsApp / Tel</label>
                <input
                  type="text"
                  className="input-dark"
                  style={{ width: '100%', marginTop: 4 }}
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="+212 632 155 430"
                />
              </div>
              <div>
                <label style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Business Email</label>
                <input
                  type="email"
                  className="input-dark"
                  style={{ width: '100%', marginTop: 4 }}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tiguidda76@gmail.com"
                />
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 10, marginTop: 10 }}>
              <div>
                <label style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>RIB (stored locally in .env only)</label>
                <input type="text" className="input-dark" style={{ width: '100%', marginTop: 4 }} value={rib} onChange={(e) => setRib(e.target.value)} />
              </div>
              <div>
                <label style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>SWIFT / BIC</label>
                <input type="text" className="input-dark" style={{ width: '100%', marginTop: 4 }} value={swift} onChange={(e) => setSwift(e.target.value)} />
              </div>
            </div>
            <div style={{ marginTop: 10 }}>
              <label style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Instagram Handle (optional)</label>
              <input
                type="text"
                className="input-dark"
                style={{ width: '100%', marginTop: 4 }}
                value={instagram}
                onChange={(e) => setInstagram(e.target.value)}
                placeholder="@themarrakechcollective"
              />
            </div>
          </div>

          {msg && (
            <div style={{ fontSize: '0.82rem', color: msg.startsWith('Error') ? '#fca5a5' : '#6ee7b7' }}>
              {msg}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
            <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <ShieldCheck size={14} color="#10b981" /> {backendOnline ? 'Stored locally in backend/.env (gitignored)' : 'Profile saved locally · Cloud API keys managed in Vercel/GitHub'}
            </span>
            <button type="submit" className="btn-primary" disabled={saving}>
              <Save size={15} /> {saving ? 'Saving...' : 'Save Configuration'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
