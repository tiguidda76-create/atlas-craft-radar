import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import zlib from 'zlib';
import { CONFIG, WA_AUTH_DIR } from './config.js';

const BLOB_API = 'https://blob.vercel-storage.com';
const WA_SESSION_BLOB_PATH = 'whatsapp_session.enc';

function deriveAesKey(secret) {
  return crypto.createHash('sha256').update(String(secret)).digest();
}

export function isCloudWaSessionConfigured() {
  return Boolean(CONFIG.blobToken && CONFIG.waSessionKey);
}

function encryptBuffer(plainBuf, secret) {
  const key = deriveAesKey(secret);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plainBuf), cipher.final()]);
  const tag = cipher.getAuthTag();
  // Format: [12-byte IV][16-byte AuthTag][Ciphertext]
  return Buffer.concat([iv, tag, encrypted]);
}

function decryptBuffer(encBuf, secret) {
  if (!encBuf || encBuf.length < 29) {
    throw new Error('Encrypted WhatsApp session payload is truncated or invalid.');
  }
  const key = deriveAesKey(secret);
  const iv = encBuf.subarray(0, 12);
  const tag = encBuf.subarray(12, 28);
  const ciphertext = encBuf.subarray(28);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

export async function uploadWhatsappSessionToCloud() {
  if (!isCloudWaSessionConfigured()) {
    return { uploaded: false, reason: 'missing_blob_token_or_wa_session_key' };
  }
  if (!fs.existsSync(path.join(WA_AUTH_DIR, 'creds.json'))) {
    return { uploaded: false, reason: 'no_local_creds' };
  }

  const files = {};
  for (const entry of fs.readdirSync(WA_AUTH_DIR, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const fullPath = path.join(WA_AUTH_DIR, entry.name);
    files[entry.name] = fs.readFileSync(fullPath).toString('base64');
  }

  const payloadJson = JSON.stringify({
    version: 1,
    updatedAt: new Date().toISOString(),
    fileCount: Object.keys(files).length,
    files,
  });

  const compressed = zlib.gzipSync(Buffer.from(payloadJson, 'utf8'));
  const encrypted = encryptBuffer(compressed, CONFIG.waSessionKey);

  const resp = await fetch(`${BLOB_API}/?pathname=${encodeURIComponent(WA_SESSION_BLOB_PATH)}`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${CONFIG.blobToken}`,
      'x-api-version': '13',
      'x-content-type': 'application/octet-stream',
      'x-add-random-suffix': '0',
      'x-allow-overwrite': '1',
      'x-vercel-blob-access': 'private',
      'Content-Type': 'application/octet-stream',
    },
    body: encrypted,
  });

  return {
    uploaded: resp.ok,
    status: resp.status,
    fileCount: Object.keys(files).length,
    bytes: encrypted.length,
  };
}

export async function downloadWhatsappSessionFromCloud() {
  if (!isCloudWaSessionConfigured()) {
    return { downloaded: false, reason: 'missing_blob_token_or_wa_session_key' };
  }

  try {
    const listResp = await fetch(`${BLOB_API}?prefix=${encodeURIComponent(WA_SESSION_BLOB_PATH)}&limit=5`, {
      headers: { Authorization: `Bearer ${CONFIG.blobToken}`, 'x-api-version': '13' },
    });
    if (!listResp.ok) return { downloaded: false, status: listResp.status };
    const listData = await listResp.json();
    const match =
      (listData.blobs || []).find((b) => b.pathname === WA_SESSION_BLOB_PATH) ||
      (listData.blobs || [])[0];
    if (!match?.url) return { downloaded: false, reason: 'not_found' };

    const dataResp = await fetch(match.url, {
      headers: { Authorization: `Bearer ${CONFIG.blobToken}` },
    });
    if (!dataResp.ok) return { downloaded: false, status: dataResp.status };

    const encBuf = Buffer.from(await dataResp.arrayBuffer());
    const compressed = decryptBuffer(encBuf, CONFIG.waSessionKey);
    const parsed = JSON.parse(zlib.gunzipSync(compressed).toString('utf8'));
    const files = parsed.files || {};
    const names = Object.keys(files);
    if (!names.includes('creds.json')) {
      return { downloaded: false, reason: 'invalid_session_archive' };
    }

    fs.mkdirSync(WA_AUTH_DIR, { recursive: true });
    for (const [name, b64] of Object.entries(files)) {
      const safeName = path.basename(name);
      fs.writeFileSync(path.join(WA_AUTH_DIR, safeName), Buffer.from(b64, 'base64'));
    }

    return {
      downloaded: true,
      fileCount: names.length,
      updatedAt: parsed.updatedAt || null,
    };
  } catch (err) {
    return { downloaded: false, error: err.message };
  }
}
