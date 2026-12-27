import { CONFIG } from './config.js';
import { connectWhatsapp, disconnectWhatsapp } from './whatsappSender.js';
import { isCloudWaSessionConfigured, uploadWhatsappSessionToCloud } from './waSessionSync.js';

const args = process.argv.slice(2);
const USE_PAIRING = args.includes('--pairing');
const phoneArg = args.find((a) => a.startsWith('--phone='));
const PAIRING_PHONE = USE_PAIRING
  ? (phoneArg ? phoneArg.slice('--phone='.length) : CONFIG.whatsappSelfNumber)
  : '';

async function main() {
  if (USE_PAIRING) {
    console.log(`Starting WhatsApp 8-digit pairing code link for +${PAIRING_PHONE}...`);
  } else {
    console.log('Starting WhatsApp one-time QR link for The Marrakech Collective...');
  }
  console.log('Your session is saved locally in outreach-autopilot/sessions/whatsapp-auth/.\n');
  try {
    const sock = await connectWhatsapp({
      allowQr: !USE_PAIRING,
      pairingPhone: PAIRING_PHONE,
      timeoutMs: 240000,
    });
    const me = sock.user?.id || 'Linked account';
    console.log(`\n[SUCCESS] WhatsApp linked successfully as: ${me}`);
    console.log('Every automated WhatsApp message will now appear directly in your phone WhatsApp chats!');
    console.log('Waiting 4 seconds for Baileys encryption keys to flush...');
    await new Promise((r) => setTimeout(r, 4000));
    await disconnectWhatsapp(sock);

    if (isCloudWaSessionConfigured()) {
      console.log('Encrypting & uploading WhatsApp session to private Vercel Blob for GitHub Actions...');
      const up = await uploadWhatsappSessionToCloud();
      if (up.uploaded) {
        console.log(`[CLOUD OK] Encrypted WhatsApp session synced (${up.fileCount} files, ${up.bytes} bytes).`);
      } else {
        console.warn(`[CLOUD WARN] Could not upload WhatsApp session: ${JSON.stringify(up)}`);
      }
    }
    process.exit(0);
  } catch (err) {
    console.error(`\n[ERROR] WhatsApp linking failed: ${err.message}`);
    process.exit(1);
  }
}

main();
