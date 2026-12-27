import fs from 'fs';
import path from 'path';
import pino from 'pino';
import qrcode from 'qrcode-terminal';
import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
} from '@whiskeysockets/baileys';
import { WA_AUTH_DIR } from './config.js';

export function hasWhatsappSession() {
  return fs.existsSync(path.join(WA_AUTH_DIR, 'creds.json'));
}

export async function connectWhatsapp({ allowQr = false, pairingPhone = '', timeoutMs = 60000 } = {}) {
  const cleanPairingPhone = String(pairingPhone || '').replace(/\D/g, '');
  if (!allowQr && !cleanPairingPhone && !hasWhatsappSession()) {
    throw new Error('WhatsApp is not linked yet. Run 1-SETUP-WHATSAPP-QR.bat once to scan the QR code from your phone.');
  }

  const { state, saveCreds } = await useMultiFileAuthState(WA_AUTH_DIR);
  const { version } = await fetchLatestBaileysVersion();

  return new Promise((resolve, reject) => {
    let settled = false;
    let currentSock = null;
    let pairingRequested = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        try { currentSock?.end?.(); } catch {}
        reject(new Error('WhatsApp connection timed out.'));
      }
    }, timeoutMs);

    const startSocket = () => {
      const sock = makeWASocket({
        version,
        auth: state,
        logger: pino({ level: 'silent' }),
        browser: Browsers.ubuntu('Chrome'),
        markOnlineOnConnect: false,
        syncFullHistory: false,
        defaultQueryTimeoutMs: 60000,
      });
      currentSock = sock;

      sock.ev.on('creds.update', saveCreds);

      sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
          if (cleanPairingPhone && !pairingRequested && !state.creds.registered) {
            pairingRequested = true;
            try {
              const code = await sock.requestPairingCode(cleanPairingPhone);
              const formatted = code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
              console.log('\n============================================================');
              console.log(`PAIRING_CODE=${formatted}`);
              console.log('ON YOUR PHONE: WhatsApp -> Linked Devices -> Link a Device');
              console.log('-> Tap "Link with phone number instead" -> Enter code above');
              console.log('============================================================\n');
            } catch (err) {
              if (!settled) {
                settled = true;
                clearTimeout(timer);
                try { sock.end(); } catch {}
                reject(new Error(`Pairing code request failed: ${err.message}`));
              }
            }
          } else if (allowQr) {
            console.log('\n============================================================');
            console.log('SCAN THIS QR CODE IN WHATSAPP ON YOUR PHONE:');
            console.log('WhatsApp -> Settings (⋮) -> Linked Devices -> Link a Device');
            console.log('============================================================\n');
            qrcode.generate(qr, { small: true });
          } else if (!cleanPairingPhone && !settled) {
            settled = true;
            clearTimeout(timer);
            try { sock.end(); } catch {}
            reject(new Error('WhatsApp session expired. Please run 1-SETUP-WHATSAPP-QR.bat to re-link.'));
          }
        }

        if (connection === 'open') {
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            setTimeout(() => resolve(sock), 2000);
          }
        } else if (connection === 'close') {
          const statusCode = lastDisconnect?.error?.output?.statusCode;
          const loggedOut = statusCode === DisconnectReason.loggedOut;
          if (!settled) {
            if (!loggedOut && statusCode === DisconnectReason.restartRequired) {
              // Normal post-QR-scan handshake restart — reconnect once automatically
              startSocket();
              return;
            }
            settled = true;
            clearTimeout(timer);
            reject(
              new Error(
                loggedOut
                  ? 'WhatsApp was logged out. Run 1-SETUP-WHATSAPP-QR.bat to re-link.'
                  : `WhatsApp closed before opening (code ${statusCode || 'unknown'}).`
              )
            );
          }
        }
      });
    };

    startSocket();
  });
}

export async function verifyWhatsappNumber(sock, digits) {
  const clean = String(digits || '').replace(/\D/g, '');
  if (clean.length < 9 || clean.length > 15) return null;
  try {
    const results = await sock.onWhatsApp(`${clean}@s.whatsapp.net`);
    const first = Array.isArray(results) ? results[0] : null;
    if (first?.exists && first?.jid) {
      return { jid: first.jid, digits: clean };
    }
    return null;
  } catch {
    return null;
  }
}

export async function sendWhatsappPitch(sock, jid, text) {
  // Subtle human-like typing pause (2.5–4.5s) before sending
  try {
    await sock.presenceSubscribe(jid);
    await sock.sendPresenceUpdate('composing', jid);
    const typingMs = 2500 + Math.floor(Math.random() * 2000);
    await new Promise((r) => setTimeout(r, typingMs));
    await sock.sendPresenceUpdate('paused', jid);
  } catch {
    // Non-fatal if presence update is ignored
  }

  const res = await sock.sendMessage(jid, { text });
  return {
    messageId: res?.key?.id || '',
    remoteJid: res?.key?.remoteJid || jid,
  };
}

export async function disconnectWhatsapp(sock) {
  if (!sock) return;
  try {
    await new Promise((r) => setTimeout(r, 1500));
    sock.end(undefined);
  } catch {}
}
