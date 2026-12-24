// Atlas Craft Radar Cloud State Sync — Syncs CRM prospects, Pitched log & Invoices across Laptop & Phone via Vercel Blob

const BLOB_API = 'https://blob.vercel-storage.com';
const STATE_PATH = 'dashboard_state.json';

async function readCloudState(token) {
  const listResp = await fetch(`${BLOB_API}?prefix=${encodeURIComponent(STATE_PATH)}&limit=5`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'x-api-version': '13',
    },
  });
  if (!listResp.ok) return null;
  const listData = await listResp.json();
  const blobs = listData.blobs || [];
  const match = blobs.find((b) => b.pathname === STATE_PATH) || blobs[0];
  if (!match?.url) return null;

  const dataResp = await fetch(match.url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!dataResp.ok) return null;
  return await dataResp.json();
}

async function writeCloudState(token, payload) {
  const resp = await fetch(`${BLOB_API}/?pathname=${encodeURIComponent(STATE_PATH)}`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${token}`,
      'x-api-version': '13',
      'x-content-type': 'application/json',
      'x-add-random-suffix': '0',
      'x-allow-overwrite': '1',
      'x-vercel-blob-access': 'private',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  if (!resp.ok) {
    const txt = await resp.text();
    throw new Error(`Blob PUT failed (${resp.status}): ${txt.slice(0, 180)}`);
  }
  return await resp.json();
}

export default async function handler(req, res) {
  const token = (process.env.BLOB_READ_WRITE_TOKEN || '').trim();
  if (!token) {
    return res.status(200).json({ configured: false, state: null });
  }

  try {
    if (req.method === 'GET') {
      const state = await readCloudState(token);
      return res.status(200).json({ configured: true, state });
    }

    if (req.method === 'POST') {
      let body = req.body || {};
      if (typeof body === 'string') {
        try {
          body = JSON.parse(body);
        } catch {
          body = {};
        }
      }

      const existing = (await readCloudState(token)) || {};
      const mergedPitched = { ...(existing.pitchedMap || {}), ...(body.pitchedMap || {}) };
      if (Array.isArray(body.removedPitchedKeys)) {
        body.removedPitchedKeys.forEach((k) => {
          delete mergedPitched[k];
        });
      }

      const nextState = {
        prospects: Array.isArray(body.prospects) ? body.prospects : existing.prospects || [],
        pitchedMap: mergedPitched,
        invoices: Array.isArray(body.invoices) ? body.invoices : existing.invoices || [],
        scannerState: body.scannerState !== undefined ? body.scannerState : existing.scannerState || null,
        swarmMission: body.swarmMission !== undefined ? body.swarmMission : existing.swarmMission || null,
        swarmHistory: Array.isArray(body.swarmHistory) ? body.swarmHistory.slice(0, 8) : existing.swarmHistory || [],
        updatedAt: new Date().toISOString(),
      };

      await writeCloudState(token, nextState);
      return res.status(200).json({ configured: true, synced: true, updatedAt: nextState.updatedAt });
    }

    return res.status(405).json({ detail: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({ detail: `Sync error: ${err.message}` });
  }
}
