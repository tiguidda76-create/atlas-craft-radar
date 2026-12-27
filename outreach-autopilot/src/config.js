import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT_DIR = path.resolve(__dirname, '..');
export const DATA_DIR = path.join(ROOT_DIR, 'data');
export const LOGS_DIR = path.join(ROOT_DIR, 'logs');
export const SESSIONS_DIR = path.join(ROOT_DIR, 'sessions');
export const WA_AUTH_DIR = path.join(SESSIONS_DIR, 'whatsapp-auth');

for (const dir of [DATA_DIR, LOGS_DIR, SESSIONS_DIR, WA_AUTH_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

// 1. Load local outreach-autopilot/.env first
dotenv.config({ path: path.join(ROOT_DIR, '.env') });

// 2. Fallback-load GOOGLE_MAPS_API_KEY and BLOB_READ_WRITE_TOKEN from atlas-craft-radar/backend/.env
const fallbackEnvPaths = [
  path.resolve(ROOT_DIR, '..', 'backend', '.env'),
  path.resolve(ROOT_DIR, '..', 'atlas-craft-radar', 'backend', '.env'),
];
for (const fallbackEnvPath of fallbackEnvPaths) {
  if (fs.existsSync(fallbackEnvPath)) {
    const parsed = dotenv.parse(fs.readFileSync(fallbackEnvPath, 'utf8'));
    for (const key of ['GOOGLE_MAPS_API_KEY', 'BLOB_READ_WRITE_TOKEN', 'ARTISAN_WHATSAPP', 'ARTISAN_EMAIL', 'ARTISAN_BRAND_NAME']) {
      if (!process.env[key] && parsed[key]) {
        process.env[key] = parsed[key];
      }
    }
    break;
  }
}

export const CONFIG = {
  gmailUser: (process.env.GMAIL_USER || process.env.ARTISAN_EMAIL || 'tiguidda76@gmail.com').trim(),
  gmailAppPassword: (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '').trim(),
  gmailFromName: (process.env.GMAIL_FROM_NAME || 'Hassan Tiguidda — The Marrakech Collective').trim(),
  whatsappSelfNumber: (process.env.WHATSAPP_SELF_NUMBER || '212632155430').replace(/\D/g, ''),
  enableGmail: String(process.env.ENABLE_GMAIL || 'true').toLowerCase() !== 'false',
  enableWhatsapp: String(process.env.ENABLE_WHATSAPP || 'true').toLowerCase() !== 'false',
  dailyEmailLimit: Math.max(1, Number(process.env.DAILY_EMAIL_LIMIT || 50)),
  dailyWhatsappLimit: Math.max(1, Number(process.env.DAILY_WHATSAPP_LIMIT || 20)),
  warmupMode: String(process.env.WARMUP_MODE || 'true').toLowerCase() === 'true',
  emailMinDelaySec: Math.max(15, Number(process.env.EMAIL_MIN_DELAY_SEC || 45)),
  emailMaxDelaySec: Math.max(30, Number(process.env.EMAIL_MAX_DELAY_SEC || 105)),
  waMinDelaySec: Math.max(45, Number(process.env.WA_MIN_DELAY_SEC || 90)),
  waMaxDelaySec: Math.max(90, Number(process.env.WA_MAX_DELAY_SEC || 210)),
  catalogueUrl: (process.env.CATALOGUE_URL || 'https://marrakech-collective-catalogue.vercel.app').replace(/\/+$/, ''),
  brandName: (process.env.BRAND_NAME || 'The Marrakech Collective').trim(),
  googleMapsApiKey: (process.env.GOOGLE_MAPS_API_KEY || '').trim(),
  blobToken: (process.env.BLOB_READ_WRITE_TOKEN || '').trim(),
  waSessionKey: (process.env.WA_SESSION_KEY || '').trim(),
  isCi: String(process.env.GITHUB_ACTIONS || process.env.CI || '').toLowerCase() === 'true',
  maskPiiInLogs:
    String(
      process.env.MASK_PII_LOGS ?? (process.env.GITHUB_ACTIONS === 'true' ? 'true' : 'false')
    ).toLowerCase() === 'true',
};
