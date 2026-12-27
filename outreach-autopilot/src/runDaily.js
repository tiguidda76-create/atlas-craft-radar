import fs from 'fs';
import path from 'path';
import { CONFIG, LOGS_DIR } from './config.js';
import { EUROPEAN_MARKETS } from './markets.js';
import {
  searchGooglePlaces,
  enrichWebsite,
  normalizePhoneDigits,
  looksLikeEuMobile,
} from './prospects.js';
import { buildEmailPitch, buildWhatsappPitch } from './pitcher.js';
import {
  isGmailConfigured,
  verifyGmailConnection,
  sendGmailPitch,
  sendDailySummaryEmail,
  closeGmailTransporter,
} from './gmailSender.js';
import {
  hasWhatsappSession,
  connectWhatsapp,
  verifyWhatsappNumber,
  sendWhatsappPitch,
  disconnectWhatsapp,
} from './whatsappSender.js';
import {
  isCloudWaSessionConfigured,
  downloadWhatsappSessionFromCloud,
  uploadWhatsappSessionToCloud,
} from './waSessionSync.js';
import {
  todayKey,
  loadLocalHistory,
  saveLocalHistory,
  loadSyncedAutopilotState,
  saveSyncedAutopilotState,
  appendCsvRow,
  buildDedupSet,
  isAlreadyContacted,
  markInDedupSet,
  readCloudCrmState,
  countCloudSentForDate,
  syncContactedToCloudCrm,
} from './crmSync.js';

const args = process.argv.slice(2);
const DRY_RUN = args.includes('--dry-run');
const TEST_SELF = args.includes('--test-self');
const EMAIL_ONLY = args.includes('--email-only');
const WHATSAPP_ONLY = args.includes('--whatsapp-only');

function parseNumFlag(prefix) {
  const found = args.find((a) => a.startsWith(prefix));
  if (!found) return null;
  const val = Number(found.slice(prefix.length));
  return Number.isFinite(val) && val >= 0 ? val : null;
}

const DATE_STR = todayKey();
const LOG_FILE = path.join(LOGS_DIR, `run-${DATE_STR}.log`);

function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}`;
  console.log(line);
  try {
    fs.appendFileSync(LOG_FILE, line + '\n', 'utf8');
  } catch {}
}

function fmtEmail(email) {
  if (!email) return '';
  if (!CONFIG.maskPiiInLogs) return email;
  const [local = '', domain = ''] = String(email).split('@');
  const tld = domain.includes('.') ? domain.slice(domain.lastIndexOf('.')) : '';
  return `${local.slice(0, 1)}***@***${tld}`;
}

function fmtPhone(digits) {
  if (!digits) return '';
  const clean = String(digits).replace(/\D/g, '');
  if (!CONFIG.maskPiiInLogs) return `+${clean}`;
  return `+${clean.slice(0, 2)}******${clean.slice(-2)}`;
}

function fmtSender() {
  return CONFIG.maskPiiInLogs ? 'configured Gmail account' : CONFIG.gmailUser;
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function randomDelayMs(minSec, maxSec) {
  const sec = minSec + Math.random() * Math.max(1, maxSec - minSec);
  return Math.round(sec * 1000);
}

function computeDailyTargets(state) {
  let emailCap = CONFIG.dailyEmailLimit;
  let waCap = CONFIG.dailyWhatsappLimit;

  const completedDays = (state.runDays || []).filter((d) => d !== DATE_STR).length;
  const completedWaDays = (state.waRunDays || []).filter((d) => d !== DATE_STR).length;
  if (CONFIG.warmupMode && !DRY_RUN && !TEST_SELF) {
    // Email warm-up: Day 1 -> 20, Day 2 -> 35, Day 3+ -> 50
    if (completedDays === 0) emailCap = Math.min(emailCap, 20);
    else if (completedDays === 1) emailCap = Math.min(emailCap, 35);

    // Extra-gentle WhatsApp warm-up (protects recently restricted numbers):
    // Day 1 -> 5, Day 2 -> 8, Day 3 -> 12, Day 4 -> 15, Day 5+ -> 20
    if (completedWaDays === 0) waCap = Math.min(waCap, 5);
    else if (completedWaDays === 1) waCap = Math.min(waCap, 8);
    else if (completedWaDays === 2) waCap = Math.min(waCap, 12);
    else if (completedWaDays === 3) waCap = Math.min(waCap, 15);
  }

  const overrideEmail = parseNumFlag('--limit-email=');
  const overrideWa = parseNumFlag('--limit-wa=');
  if (overrideEmail !== null) emailCap = overrideEmail;
  if (overrideWa !== null) waCap = overrideWa;
  if (EMAIL_ONLY) waCap = 0;
  if (WHATSAPP_ONLY) emailCap = 0;

  return { emailCap, waCap, completedDays };
}

async function runSelfTest() {
  log('=== SELF-TEST MODE: Sending 1 test email + 1 test WhatsApp to YOUR own accounts ===');
  const fakeProspect = {
    name: 'Atelier Lumière Paris (TEST)',
    country: 'France',
    language: 'fr',
    suggested_categories: ['Lighting & Pendants', 'Wooden Tableware & Trays'],
  };

  if (CONFIG.enableGmail && !WHATSAPP_ONLY) {
    if (!isGmailConfigured()) {
      log('[SKIP Gmail] GMAIL_APP_PASSWORD not set yet in outreach-autopilot/.env');
    } else {
      await verifyGmailConnection();
      const pitch = buildEmailPitch(fakeProspect);
      const res = await sendGmailPitch({
        to: CONFIG.gmailUser,
        subject: `[TEST] ${pitch.subject}`,
        text: pitch.text,
      });
      log(`[OK Gmail] Sent test email to ${fmtSender()} (ID: ${res.messageId}) — Check your Gmail Sent folder!`);
      closeGmailTransporter();
    }
  }

  if (CONFIG.enableWhatsapp && !EMAIL_ONLY) {
    if (isCloudWaSessionConfigured() && (CONFIG.isCi || !hasWhatsappSession())) {
      const dl = await downloadWhatsappSessionFromCloud();
      log(`[WA CLOUD] Session restore: ${dl.downloaded ? `OK (${dl.fileCount} files)` : dl.reason || dl.error || 'unavailable'}`);
    }
    if (!hasWhatsappSession()) {
      log('[SKIP WhatsApp] Not linked yet. Run 1-SETUP-WHATSAPP-QR.bat once first.');
    } else {
      const sock = await connectWhatsapp({ allowQr: false, timeoutMs: 45000 });
      const check = await verifyWhatsappNumber(sock, CONFIG.whatsappSelfNumber);
      if (!check) {
        log(`[WARN WhatsApp] Could not verify self number ${fmtPhone(CONFIG.whatsappSelfNumber)}`);
      } else {
        const waText = `[TEST AUTOPILOT]\n\n${buildWhatsappPitch(fakeProspect)}`;
        const res = await sendWhatsappPitch(sock, check.jid, waText);
        log(`[OK WhatsApp] Sent test WhatsApp to ${fmtPhone(check.digits)} (ID: ${res.messageId}) — Check your WhatsApp app!`);
      }
      await disconnectWhatsapp(sock);
      if (isCloudWaSessionConfigured()) {
        const up = await uploadWhatsappSessionToCloud();
        log(`[WA CLOUD] Session saved: ${up.uploaded ? `OK (${up.fileCount} files)` : up.reason || up.status}`);
      }
    }
  }
  log('=== SELF-TEST COMPLETE ===');
}

async function main() {
  if (TEST_SELF) {
    await runSelfTest();
    return;
  }

  log('========================================================================');
  log(`THE MARRAKECH COLLECTIVE — DAILY OUTREACH AUTOPILOT (${DATE_STR})`);
  log(`Mode: ${DRY_RUN ? 'DRY-RUN (0 messages will be sent)' : 'LIVE AUTOMATION'} | Environment: ${CONFIG.isCi ? 'GitHub Actions Cloud' : 'Local'}`);
  log('========================================================================');

  const localHistory = loadLocalHistory();
  const { state, fromCloud } = await loadSyncedAutopilotState();
  log(`Autopilot state loaded (${fromCloud ? 'synced with Vercel Blob cloud' : 'local only'}, nextMarketIndex=${state.nextMarketIndex}, prior runDays=${(state.runDays || []).length}).`);

  // Load Atlas Craft Radar Cloud CRM up front for global deduplication + cloud daily cap check
  log('Syncing deduplication list from Atlas Craft Radar Cloud CRM...');
  const cloudState = await readCloudCrmState();
  const { emailCap, waCap, completedDays } = computeDailyTargets(state);

  // Enforce strict per-day cap across local history, cloud autopilot state, and Cloud CRM
  const localTodayEmail = localHistory.filter((r) => r.date === DATE_STR && r.channel === 'Email').length;
  const localTodayWa = localHistory.filter((r) => r.date === DATE_STR && r.channel === 'WhatsApp').length;
  const stateTodayEmail = Number(state.dailyCounts?.[DATE_STR]?.email || 0);
  const stateTodayWa = Number(state.dailyCounts?.[DATE_STR]?.wa || 0);
  const cloudToday = countCloudSentForDate(cloudState, DATE_STR);

  const sentTodayEmail = Math.max(localTodayEmail, stateTodayEmail, cloudToday.email);
  const sentTodayWa = Math.max(localTodayWa, stateTodayWa, cloudToday.wa);

  const remainingEmail = DRY_RUN ? Math.min(emailCap, 8) : Math.max(0, emailCap - sentTodayEmail);
  const remainingWa = DRY_RUN ? Math.min(waCap, 4) : Math.max(0, waCap - sentTodayWa);

  log(
    `Daily targets (warmup=${CONFIG.warmupMode}, prior days=${completedDays}): ` +
      `Email ${sentTodayEmail}/${emailCap} (remaining: ${remainingEmail}) | ` +
      `WhatsApp ${sentTodayWa}/${waCap} (remaining: ${remainingWa})`
  );

  if (!DRY_RUN && remainingEmail === 0 && remainingWa === 0) {
    log('Today’s full outreach quota has already been reached. Exiting safely to protect account health.');
    return;
  }

  // Pre-flight channel checks in LIVE mode
  let canSendGmail = !DRY_RUN && CONFIG.enableGmail && remainingEmail > 0;
  let canSendWa = !DRY_RUN && CONFIG.enableWhatsapp && remainingWa > 0;
  let waSock = null;

  if (canSendGmail) {
    if (!isGmailConfigured()) {
      log('[WARN] GMAIL_APP_PASSWORD is missing — skipping live Gmail sends.');
      canSendGmail = false;
    } else {
      try {
        await verifyGmailConnection();
        log(`[OK] Gmail SMTP ready for ${fmtSender()}`);
      } catch (err) {
        log(`[ERROR] Gmail SMTP verification failed: ${err.message}`);
        canSendGmail = false;
      }
    }
  }

  let waLoggedOut = false;
  if (canSendWa) {
    if (isCloudWaSessionConfigured() && (CONFIG.isCi || !hasWhatsappSession())) {
      const dl = await downloadWhatsappSessionFromCloud();
      log(`[WA CLOUD] Session restore: ${dl.downloaded ? `OK (${dl.fileCount} files)` : dl.reason || dl.error || 'unavailable'}`);
    }
    if (!hasWhatsappSession()) {
      log('[WARN] WhatsApp not linked yet (run 1-SETUP-WHATSAPP-QR.bat once) — skipping live WhatsApp sends.');
      canSendWa = false;
    } else {
      try {
        waSock = await connectWhatsapp({ allowQr: false, timeoutMs: 45000 });
        log(`[OK] WhatsApp Multi-Device connected (${CONFIG.maskPiiInLogs ? 'linked' : waSock.user?.id || 'linked'})`);
      } catch (err) {
        log(`[ERROR] WhatsApp connection failed: ${err.message}`);
        if (/logged out|expired/i.test(err.message)) waLoggedOut = true;
        canSendWa = false;
      }
    }
  }

  if (!DRY_RUN && !canSendGmail && !canSendWa) {
    log('Neither Gmail nor WhatsApp is ready to send. Configure secrets/.env first. Exiting.');
    return;
  }

  const dedupSet = buildDedupSet(localHistory, cloudState);
  log(`Loaded ${dedupSet.size} previously contacted keys to guarantee zero duplicate outreach.`);

  // Hunt fresh European boutiques across rotating markets
  const targetEmailPool = DRY_RUN ? remainingEmail : (canSendGmail ? remainingEmail : 0);
  const targetWaPool = DRY_RUN ? remainingWa : (canSendWa ? remainingWa : 0);

  const emailQueue = [];
  const waCandidates = [];
  const marketsUsed = [];
  const maxMarketsPerRun = DRY_RUN ? 2 : 20;

  let marketIdx = Number(state.nextMarketIndex || 0) % EUROPEAN_MARKETS.length;
  let marketsScanned = 0;

  while (
    marketsScanned < maxMarketsPerRun &&
    (emailQueue.length < targetEmailPool || waCandidates.length < targetWaPool * 3)
  ) {
    const market = EUROPEAN_MARKETS[marketIdx];
    marketIdx = (marketIdx + 1) % EUROPEAN_MARKETS.length;
    marketsScanned++;
    marketsUsed.push(`${market.query} (${market.code})`);

    log(`Searching Google Places [${marketsScanned}/${maxMarketsPerRun}]: "${market.query}"...`);
    let places = [];
    try {
      places = await searchGooglePlaces(market, 20);
      log(`  Found ${places.length} independent boutiques (chains filtered).`);
    } catch (err) {
      log(`  [ERROR] Places search failed: ${err.message}`);
      break;
    }

    // Filter out already contacted places before scraping websites
    const freshPlaces = places.filter((p) => !isAlreadyContacted(p, dedupSet));
    log(`  Fresh uncontacted boutiques: ${freshPlaces.length}`);

    // Enrich websites in polite parallel batches of 4
    for (let i = 0; i < freshPlaces.length; i += 4) {
      if (emailQueue.length >= targetEmailPool && waCandidates.length >= targetWaPool * 3) break;
      const batch = freshPlaces.slice(i, i + 4);
      const enrichedBatch = await Promise.all(
        batch.map(async (p) => {
          const info = await enrichWebsite(p.website);
          const phoneDigits = info.whatsappNumber || normalizePhoneDigits(p.phone);
          return {
            ...p,
            email: info.email,
            whatsappNumber: phoneDigits,
            hasExplicitWaLink: Boolean(info.whatsappNumber),
            isMobileLikely: Boolean(info.whatsappNumber) || looksLikeEuMobile(phoneDigits),
          };
        })
      );

      for (const p of enrichedBatch) {
        if (isAlreadyContacted(p, dedupSet)) continue;
        // PRIORITY 1: Gmail outreach first if prospect has a verified email
        if (p.email && emailQueue.length < targetEmailPool) {
          emailQueue.push(p);
          markInDedupSet(p, dedupSet);
        } else if (p.whatsappNumber && waCandidates.length < targetWaPool * 3) {
          waCandidates.push(p);
          markInDedupSet(p, dedupSet);
        }
      }
    }
  }

  // Sort WhatsApp candidates: explicit wa.me links & mobile numbers first!
  waCandidates.sort((a, b) => {
    const sa = (a.hasExplicitWaLink ? 2 : 0) + (a.isMobileLikely ? 1 : 0);
    const sb = (b.hasExplicitWaLink ? 2 : 0) + (b.isMobileLikely ? 1 : 0);
    return sb - sa;
  });

  log(
    `Prospect hunt finished: ${emailQueue.length} Gmail prospects ready | ` +
      `${waCandidates.length} WhatsApp candidates found (will verify onWhatsApp before sending).`
  );

  // DRY-RUN PREVIEW
  if (DRY_RUN) {
    log('\n--- DRY-RUN GMAIL QUEUE PREVIEW ---');
    emailQueue.forEach((p, idx) => {
      const pitch = buildEmailPitch(p);
      log(`  [EMAIL ${idx + 1}] ${p.name} (${p.country}) <${fmtEmail(p.email)}> | Subject: "${pitch.subject}"`);
    });
    log('\n--- DRY-RUN WHATSAPP QUEUE PREVIEW ---');
    waCandidates.slice(0, remainingWa).forEach((p, idx) => {
      log(
        `  [WA ${idx + 1}] ${p.name} (${p.country}) ${fmtPhone(p.whatsappNumber)} ` +
          `(${p.hasExplicitWaLink ? 'wa.me link' : p.isMobileLikely ? 'EU mobile' : 'phone'})`
      );
    });
    if (emailQueue[0] && !CONFIG.maskPiiInLogs) {
      const sample = buildEmailPitch(emailQueue[0]);
      log('\n--- SAMPLE GENERATED EMAIL ---\nSubject: ' + sample.subject + '\n\n' + sample.text);
    }
    log('\n[DRY-RUN COMPLETE] Zero emails or WhatsApps were sent.');
    return;
  }

  // Persist rotated market index to local & cloud so tomorrow searches fresh European cities
  state.nextMarketIndex = marketIdx;
  await saveSyncedAutopilotState(state);

  const newlySentRecords = [];
  const pendingCloudSync = [];
  const emailSentTodayList = [];
  const waSentTodayList = [];
  const failures = [];

  const checkpointCloud = async (force = false) => {
    if (!force && pendingCloudSync.length < 10) return;
    if (pendingCloudSync.length > 0) {
      const batch = pendingCloudSync.splice(0, pendingCloudSync.length);
      const syncRes = await syncContactedToCloudCrm(batch);
      log(`  [CLOUD SYNC] Synced ${batch.length} prospects to Atlas Craft Radar CRM (${JSON.stringify(syncRes)})`);
    }
    state.dailyCounts = {
      ...(state.dailyCounts || {}),
      [DATE_STR]: {
        email: sentTodayEmail + emailSentTodayList.length,
        wa: sentTodayWa + waSentTodayList.length,
      },
    };
    if (emailSentTodayList.length > 0 && !(state.runDays || []).includes(DATE_STR)) {
      state.runDays = [...(state.runDays || []), DATE_STR];
    }
    if (waSentTodayList.length > 0 && !(state.waRunDays || []).includes(DATE_STR)) {
      state.waRunDays = [...(state.waRunDays || []), DATE_STR];
    }
    await saveSyncedAutopilotState(state);
  };

  // =========================================================================
  // PHASE 1 (PRIORITY): GMAIL OUTREACH (up to 50/day -> appears in Gmail Sent)
  // =========================================================================
  if (canSendGmail && emailQueue.length > 0) {
    log(`\n>>> PHASE 1: Starting Gmail outreach (${emailQueue.length} prospects, spaced ${CONFIG.emailMinDelaySec}–${CONFIG.emailMaxDelaySec}s)...`);
    for (let i = 0; i < emailQueue.length; i++) {
      const prospect = emailQueue[i];
      const pitch = buildEmailPitch(prospect);
      try {
        const res = await sendGmailPitch({
          to: prospect.email,
          subject: pitch.subject,
          text: pitch.text,
        });
        const rec = {
          date: DATE_STR,
          timestamp: new Date().toISOString(),
          channel: 'Email',
          place_id: prospect.place_id,
          name: prospect.name,
          country: prospect.country,
          address: prospect.address,
          language: pitch.lang,
          email: prospect.email,
          phone: prospect.phone,
          website: prospect.website,
          subject: pitch.subject,
          messageId: res.messageId,
          status: 'sent',
        };
        localHistory.push(rec);
        saveLocalHistory(localHistory);
        appendCsvRow(rec);
        newlySentRecords.push(rec);
        pendingCloudSync.push(rec);
        emailSentTodayList.push(rec);
        log(`  [EMAIL ${i + 1}/${emailQueue.length}] SENT -> ${prospect.name} <${fmtEmail(prospect.email)}> (${prospect.country})`);
        await checkpointCloud(false);
      } catch (err) {
        const msg = `Email failed for ${prospect.name} <${fmtEmail(prospect.email)}>: ${err.message}`;
        log(`  [ERROR] ${msg}`);
        failures.push(`Email failed for ${prospect.name} <${prospect.email}>: ${err.message}`);
        if (/550|421|quota|limit|blocked|auth/i.test(err.message)) {
          log('  [SAFETY HALT] Gmail reported a rate/auth limit. Stopping email phase immediately.');
          break;
        }
      }

      if (i < emailQueue.length - 1) {
        const delayMs = randomDelayMs(CONFIG.emailMinDelaySec, CONFIG.emailMaxDelaySec);
        log(`  Waiting ${Math.round(delayMs / 1000)}s before next email...`);
        await sleep(delayMs);
      }
    }
  }

  // =========================================================================
  // PHASE 2: WHATSAPP OUTREACH (max 20/day -> appears in real WhatsApp chats)
  // =========================================================================
  if (canSendWa && waSock && waCandidates.length > 0 && targetWaPool > 0) {
    log(`\n>>> PHASE 2: Starting WhatsApp outreach (max ${targetWaPool} messages, spaced ${CONFIG.waMinDelaySec}–${CONFIG.waMaxDelaySec}s)...`);
    for (const prospect of waCandidates) {
      if (waSentTodayList.length >= targetWaPool) break;

      const verified = await verifyWhatsappNumber(waSock, prospect.whatsappNumber);
      if (!verified) {
        log(`  [SKIP WA] ${prospect.name} (${fmtPhone(prospect.whatsappNumber)}) is not registered on WhatsApp.`);
        continue;
      }

      const waText = buildWhatsappPitch(prospect);
      try {
        const res = await sendWhatsappPitch(waSock, verified.jid, waText);
        const rec = {
          date: DATE_STR,
          timestamp: new Date().toISOString(),
          channel: 'WhatsApp',
          place_id: prospect.place_id,
          name: prospect.name,
          country: prospect.country,
          address: prospect.address,
          language: prospect.language,
          email: prospect.email || '',
          whatsappNumber: verified.digits,
          phone: prospect.phone,
          website: prospect.website,
          messageId: res.messageId,
          status: 'sent',
        };
        localHistory.push(rec);
        saveLocalHistory(localHistory);
        appendCsvRow(rec);
        newlySentRecords.push(rec);
        pendingCloudSync.push(rec);
        waSentTodayList.push(rec);
        log(`  [WA ${waSentTodayList.length}/${targetWaPool}] SENT -> ${prospect.name} (${fmtPhone(verified.digits)}, ${prospect.country})`);
        await checkpointCloud(false);
      } catch (err) {
        const msg = `WhatsApp failed for ${prospect.name} (${fmtPhone(verified.digits)}): ${err.message}`;
        log(`  [ERROR] ${msg}`);
        failures.push(`WhatsApp failed for ${prospect.name} (+${verified.digits}): ${err.message}`);
        if (/rate|ban|closed|logged out|429|401/i.test(err.message)) {
          if (/logged out|401/i.test(err.message)) waLoggedOut = true;
          log('  [SAFETY HALT] WhatsApp connection/rate issue detected. Stopping WhatsApp phase immediately.');
          break;
        }
      }

      if (waSentTodayList.length < targetWaPool) {
        const delayMs = randomDelayMs(CONFIG.waMinDelaySec, CONFIG.waMaxDelaySec);
        log(`  Waiting ${Math.round(delayMs / 1000)}s before next WhatsApp message...`);
        await sleep(delayMs);
      }
    }
  }

  // =========================================================================
  // PHASE 3: FINAL SYNC TO ATLAS CRAFT RADAR CLOUD CRM + DAILY SUMMARY EMAIL
  // =========================================================================
  await checkpointCloud(true);

  if (newlySentRecords.length > 0 && canSendGmail) {
    try {
      await sendDailySummaryEmail({
        dateStr: DATE_STR,
        emailSent: emailSentTodayList,
        waSent: waSentTodayList,
        marketsUsed,
        failures,
      });
      log(`Daily summary report emailed to ${fmtSender()}.`);
    } catch (err) {
      log(`[WARN] Could not send summary email: ${err.message}`);
    }
  }

  closeGmailTransporter();
  await disconnectWhatsapp(waSock);
  if (waSock && !waLoggedOut && isCloudWaSessionConfigured()) {
    try {
      const up = await uploadWhatsappSessionToCloud();
      log(`[WA CLOUD] Updated WhatsApp session persisted: ${up.uploaded ? `OK (${up.fileCount} files)` : up.reason || up.status}`);
    } catch (err) {
      log(`[WA CLOUD WARN] Could not save updated session: ${err.message}`);
    }
  }

  log('========================================================================');
  log(`DONE! Gmail sent: ${emailSentTodayList.length} | WhatsApp sent: ${waSentTodayList.length} | Failures: ${failures.length}`);
  log('========================================================================');
}

main().catch((err) => {
  log(`[FATAL] ${err.stack || err.message}`);
  closeGmailTransporter();
  process.exit(1);
});
