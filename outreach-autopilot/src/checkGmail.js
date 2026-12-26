import { CONFIG } from './config.js';
import { verifyGmailConnection, closeGmailTransporter } from './gmailSender.js';

async function main() {
  console.log(`Checking Gmail SMTP connection for: ${CONFIG.gmailUser}`);
  try {
    await verifyGmailConnection();
    console.log('[SUCCESS] Gmail SMTP authenticated! Emails will appear directly in your Gmail Sent folder.');
    closeGmailTransporter();
    process.exit(0);
  } catch (err) {
    console.error(`[ERROR] Gmail SMTP check failed: ${err.message}`);
    console.error('\nHow to fix in 30 seconds:');
    console.error('1. Open https://myaccount.google.com/apppasswords while signed into tiguidda76@gmail.com');
    console.error('2. Create an App Password named "Marrakech Autopilot"');
    console.error('3. Paste the 16-character password into outreach-autopilot/.env next to GMAIL_APP_PASSWORD=');
    process.exit(1);
  }
}

main();
