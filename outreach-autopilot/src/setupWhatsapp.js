import { connectWhatsapp, disconnectWhatsapp } from './whatsappSender.js';

async function main() {
  console.log('Starting WhatsApp one-time QR link for The Marrakech Collective...');
  console.log('Your session is saved locally in outreach-autopilot/sessions/whatsapp-auth/.\n');
  try {
    const sock = await connectWhatsapp({ allowQr: true, timeoutMs: 180000 });
    const me = sock.user?.id || 'Linked account';
    console.log(`\n[SUCCESS] WhatsApp linked successfully as: ${me}`);
    console.log('Every automated WhatsApp message will now appear directly in your phone WhatsApp chats!');
    console.log('Closing connection cleanly in 3 seconds...');
    await new Promise((r) => setTimeout(r, 3000));
    await disconnectWhatsapp(sock);
    process.exit(0);
  } catch (err) {
    console.error(`\n[ERROR] WhatsApp linking failed: ${err.message}`);
    process.exit(1);
  }
}

main();
