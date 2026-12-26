import nodemailer from 'nodemailer';
import { CONFIG } from './config.js';

let cachedTransporter = null;

export function isGmailConfigured() {
  return Boolean(CONFIG.gmailUser && CONFIG.gmailAppPassword && CONFIG.gmailAppPassword.length >= 16);
}

export function getGmailTransporter() {
  if (!isGmailConfigured()) {
    throw new Error(
      `GMAIL_APP_PASSWORD is missing in outreach-autopilot/.env. Create a 16-char Google App Password at https://myaccount.google.com/apppasswords for ${CONFIG.gmailUser}`
    );
  }
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: {
        user: CONFIG.gmailUser,
        pass: CONFIG.gmailAppPassword,
      },
      pool: true,
      maxConnections: 1,
      maxMessages: 60,
    });
  }
  return cachedTransporter;
}

export async function verifyGmailConnection() {
  const transporter = getGmailTransporter();
  await transporter.verify();
  return true;
}

export async function sendGmailPitch({ to, subject, text }) {
  const transporter = getGmailTransporter();
  // Plain-text personal email sent via Gmail SMTP lands directly in Gmail's Sent folder
  // and avoids heavy marketing HTML that triggers Gmail's Promotions/Spam tabs.
  const info = await transporter.sendMail({
    from: `"${CONFIG.gmailFromName}" <${CONFIG.gmailUser}>`,
    to,
    replyTo: CONFIG.gmailUser,
    subject,
    text,
  });
  return {
    messageId: info.messageId,
    accepted: info.accepted,
    response: info.response,
  };
}

export async function sendDailySummaryEmail({ dateStr, emailSent, waSent, marketsUsed, failures }) {
  if (!isGmailConfigured()) return null;
  const lines = [
    `The Marrakech Collective — Daily Outreach Report (${dateStr})`,
    `============================================================`,
    `Gmail Sent Today:    ${emailSent.length}`,
    `WhatsApp Sent Today: ${waSent.length}`,
    `Markets Covered:     ${marketsUsed.join(' | ') || 'N/A'}`,
    ``,
    `--- GMAIL PROSPECTS SENT (${emailSent.length}) ---`,
    ...(emailSent.length
      ? emailSent.map((p, i) => `${i + 1}. ${p.name} (${p.country}) — ${p.email}`)
      : ['None']),
    ``,
    `--- WHATSAPP PROSPECTS SENT (${waSent.length}) ---`,
    ...(waSent.length
      ? waSent.map((p, i) => `${i + 1}. ${p.name} (${p.country}) — +${p.whatsappNumber}`)
      : ['None']),
  ];
  if (failures.length) {
    lines.push('', `--- SKIPPED / ERRORS (${failures.length}) ---`, ...failures.slice(0, 20));
  }
  lines.push(
    '',
    'All sent emails are visible in your Gmail Sent folder, all sent WhatsApp messages are visible in your WhatsApp chats, and all contacted boutiques have been synced to Atlas Craft Radar.'
  );

  return sendGmailPitch({
    to: CONFIG.gmailUser,
    subject: `[Outreach Report ${dateStr}] ${emailSent.length} Gmail + ${waSent.length} WhatsApp Sent`,
    text: lines.join('\n'),
  });
}

export function closeGmailTransporter() {
  if (cachedTransporter) {
    cachedTransporter.close();
    cachedTransporter = null;
  }
}
