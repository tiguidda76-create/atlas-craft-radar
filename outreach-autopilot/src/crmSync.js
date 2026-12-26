import fs from 'fs';
import path from 'path';
import { CONFIG, DATA_DIR } from './config.js';

const HISTORY_FILE = path.join(DATA_DIR, 'outreach-history.json');
const STATE_FILE = path.join(DATA_DIR, 'autopilot-state.json');
const CSV_FILE = path.join(DATA_DIR, 'sent-log.csv');

const BLOB_API = 'https://blob.vercel-storage.com';
const STATE_PATH = 'dashboard_state.json';
const AUTOPILOT_STATE_PATH = 'autopilot_state.json';

async function readPrivateBlobJson(pathname) {
  if (!CONFIG.blobToken) return null;
  try {
    const listResp = await fetch(`${BLOB_API}?prefix=${encodeURIComponent(pathname)}&limit=5`, {
      headers: { Authorization: `Bearer ${CONFIG.blobToken}`, 'x-api-version': '13' },
    });
    if (!listResp.ok) return null;
    const listData = await listResp.json();
    const match = (listData.blobs || []).find((b) => b.pathname === pathname) || (listData.blobs || [])[0];
    if (!match?.url) return null;

    const dataResp = await fetch(match.url, {
      headers: { Authorization: `Bearer ${CONFIG.blobToken}` },
    });
    if (!dataResp.ok) return null;
    return await dataResp.json();
  } catch {
    return null;
  }
}

async function writePrivateBlobJson(pathname, payload) {
  if (!CONFIG.blobToken) return { synced: false, reason: 'missing_token' };
  try {
    const resp = await fetch(`${BLOB_API}/?pathname=${encodeURIComponent(pathname)}`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${CONFIG.blobToken}`,
        'x-api-version': '13',
        'x-content-type': 'application/json',
        'x-add-random-suffix': '0',
        'x-allow-overwrite': '1',
        'x-vercel-blob-access': 'private',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    return { synced: resp.ok, status: resp.status };
  } catch (err) {
    return { synced: false, error: err.message };
  }
}

export function todayKey() {
  const now = new Date();
  return now.toISOString().slice(0, 10);
}

export function loadLocalHistory() {
  if (!fs.existsSync(HISTORY_FILE)) return [];
  try {
    return JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf8'));
  } catch {
    return [];
  }
}

export function saveLocalHistory(records) {
  fs.writeFileSync(HISTORY_FILE, JSON.stringify(records, null, 2) + '\n', 'utf8');
}

export function loadAutopilotState() {
  if (!fs.existsSync(STATE_FILE)) {
    return { nextMarketIndex: 0, runDays: [], waRunDays: [], dailyCounts: {} };
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    return {
      nextMarketIndex: Number(parsed.nextMarketIndex || 0),
      runDays: Array.isArray(parsed.runDays) ? parsed.runDays : [],
      waRunDays: Array.isArray(parsed.waRunDays) ? parsed.waRunDays : [],
      dailyCounts: parsed.dailyCounts && typeof parsed.dailyCounts === 'object' ? parsed.dailyCounts : {},
      updatedAt: parsed.updatedAt || null,
    };
  } catch {
    return { nextMarketIndex: 0, runDays: [], waRunDays: [], dailyCounts: {} };
  }
}

export function saveAutopilotState(state) {
  const pruned = pruneDailyCounts(state);
  fs.writeFileSync(STATE_FILE, JSON.stringify(pruned, null, 2) + '\n', 'utf8');
}

function pruneDailyCounts(state) {
  const counts = state.dailyCounts && typeof state.dailyCounts === 'object' ? state.dailyCounts : {};
  const recentKeys = Object.keys(counts).sort().slice(-45);
  const nextCounts = {};
  for (const k of recentKeys) nextCounts[k] = counts[k];
  return {
    nextMarketIndex: Number(state.nextMarketIndex || 0),
    runDays: Array.from(new Set(state.runDays || [])).sort(),
    waRunDays: Array.from(new Set(state.waRunDays || [])).sort(),
    dailyCounts: nextCounts,
    updatedAt: state.updatedAt || new Date().toISOString(),
  };
}

export function mergeAutopilotStates(localState, cloudState) {
  const local = localState || { nextMarketIndex: 0, runDays: [], waRunDays: [], dailyCounts: {} };
  const cloud = cloudState || null;
  if (!cloud) return pruneDailyCounts(local);

  const localTs = local.updatedAt ? Date.parse(local.updatedAt) : 0;
  const cloudTs = cloud.updatedAt ? Date.parse(cloud.updatedAt) : 0;
  const preferCloudIndex =
    cloudTs > localTs ||
    (cloudTs === localTs && Number(cloud.nextMarketIndex || 0) >= Number(local.nextMarketIndex || 0));

  const mergedCounts = {};
  const allDays = new Set([
    ...Object.keys(local.dailyCounts || {}),
    ...Object.keys(cloud.dailyCounts || {}),
  ]);
  for (const d of allDays) {
    const l = local.dailyCounts?.[d] || {};
    const c = cloud.dailyCounts?.[d] || {};
    mergedCounts[d] = {
      email: Math.max(Number(l.email || 0), Number(c.email || 0)),
      wa: Math.max(Number(l.wa || 0), Number(c.wa || 0)),
    };
  }

  return pruneDailyCounts({
    nextMarketIndex: preferCloudIndex ? Number(cloud.nextMarketIndex || 0) : Number(local.nextMarketIndex || 0),
    runDays: [...(local.runDays || []), ...(cloud.runDays || [])],
    waRunDays: [...(local.waRunDays || []), ...(cloud.waRunDays || [])],
    dailyCounts: mergedCounts,
    updatedAt: new Date(Math.max(localTs, cloudTs, Date.now())).toISOString(),
  });
}

export async function loadSyncedAutopilotState() {
  const local = loadAutopilotState();
  const cloud = await readPrivateBlobJson(AUTOPILOT_STATE_PATH);
  const merged = mergeAutopilotStates(local, cloud);
  saveAutopilotState(merged);
  return { state: merged, fromCloud: Boolean(cloud) };
}

export async function saveSyncedAutopilotState(state) {
  const clean = pruneDailyCounts({ ...state, updatedAt: new Date().toISOString() });
  saveAutopilotState(clean);
  const cloudRes = await writePrivateBlobJson(AUTOPILOT_STATE_PATH, clean);
  return { localSaved: true, cloudRes };
}

export function countCloudSentForDate(cloudState, dateStr) {
  let email = 0;
  let wa = 0;
  if (!cloudState?.pitchedMap) return { email, wa };
  for (const entry of Object.values(cloudState.pitchedMap)) {
    if (!entry || entry.source !== 'outreach-autopilot') continue;
    const entryDate = String(entry.date || '').slice(0, 10);
    if (entryDate !== dateStr) continue;
    if (entry.channel === 'Email') email++;
    else if (entry.channel === 'WhatsApp') wa++;
  }
  return { email, wa };
}

export function appendCsvRow(record) {
  const header = 'date,timestamp,channel,name,country,email,whatsapp,website,status,message_id\n';
  if (!fs.existsSync(CSV_FILE)) {
    fs.writeFileSync(CSV_FILE, header, 'utf8');
  }
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const row = [
    record.date,
    record.timestamp,
    record.channel,
    record.name,
    record.country,
    record.email || '',
    record.whatsappNumber || '',
    record.website || '',
    record.status || 'sent',
    record.messageId || '',
  ]
    .map(esc)
    .join(',');
  fs.appendFileSync(CSV_FILE, row + '\n', 'utf8');
}

export function getDomainKey(url) {
  try {
    const u = new URL(url.startsWith('http') ? url : `https://${url}`);
    return u.hostname.replace(/^www\./i, '').toLowerCase();
  } catch {
    return '';
  }
}

export function buildDedupSet(localHistory, cloudState) {
  const set = new Set();
  const addKey = (k) => {
    const clean = String(k || '').trim().toLowerCase();
    if (clean) set.add(clean);
  };

  for (const r of localHistory || []) {
    addKey(r.place_id);
    addKey(r.email);
    addKey(r.whatsappNumber);
    addKey(getDomainKey(r.website));
    addKey(`name:${(r.name || '').toLowerCase()}`);
  }

  if (cloudState) {
    for (const key of Object.keys(cloudState.pitchedMap || {})) {
      addKey(key);
    }
    for (const p of cloudState.prospects || []) {
      addKey(p.place_id);
      addKey(p.email);
      addKey(String(p.phone || '').replace(/\D/g, ''));
      addKey(getDomainKey(p.website));
      addKey(`name:${(p.name || '').toLowerCase()}`);
    }
  }
  return set;
}

export function isAlreadyContacted(prospect, dedupSet) {
  const checks = [
    prospect.place_id,
    prospect.email,
    prospect.whatsappNumber,
    String(prospect.phone || '').replace(/\D/g, ''),
    getDomainKey(prospect.website),
    `name:${(prospect.name || '').toLowerCase()}`,
  ];
  return checks.some((k) => k && dedupSet.has(String(k).trim().toLowerCase()));
}

export function markInDedupSet(prospect, dedupSet) {
  for (const k of [
    prospect.place_id,
    prospect.email,
    prospect.whatsappNumber,
    String(prospect.phone || '').replace(/\D/g, ''),
    getDomainKey(prospect.website),
    `name:${(prospect.name || '').toLowerCase()}`,
  ]) {
    if (k) dedupSet.add(String(k).trim().toLowerCase());
  }
}

export async function readCloudCrmState() {
  return readPrivateBlobJson(STATE_PATH);
}

export async function syncContactedToCloudCrm(newRecords) {
  if (!CONFIG.blobToken || !newRecords.length) return { synced: false };
  try {
    const existing = (await readCloudCrmState()) || {};
    const pitchedMap = { ...(existing.pitchedMap || {}) };
    const prospects = Array.isArray(existing.prospects) ? [...existing.prospects] : [];
    const existingKeys = new Set(prospects.map((p) => (p.email || p.place_id || p.name || '').toLowerCase()));

    for (const r of newRecords) {
      const key = (r.place_id || r.email || r.name || '').toLowerCase();
      if (key) {
        pitchedMap[key] = {
          name: r.name,
          channel: r.channel,
          date: r.timestamp,
          source: 'outreach-autopilot',
        };
      }
      const dedup = (r.email || r.place_id || r.name || '').toLowerCase();
      if (!existingKeys.has(dedup)) {
        existingKeys.add(dedup);
        prospects.unshift({
          id: `auto-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          place_id: r.place_id || '',
          name: r.name,
          country: r.country || 'Europe',
          address: r.address || '',
          website: r.website || '',
          email: r.email || '',
          phone: r.whatsappNumber ? `+${r.whatsappNumber}` : r.phone || '',
          status: 'Pitched',
          channel: r.channel,
          notes: `Auto-sent via ${r.channel} on ${r.date} (${r.language?.toUpperCase() || 'EN'})`,
          createdAt: r.timestamp,
          pitchedAt: r.timestamp,
        });
      }
    }

    const nextState = {
      ...existing,
      prospects: prospects.slice(0, 1500),
      pitchedMap,
      updatedAt: new Date().toISOString(),
    };

    return await writePrivateBlobJson(STATE_PATH, nextState);
  } catch (err) {
    return { synced: false, error: err.message };
  }
}
