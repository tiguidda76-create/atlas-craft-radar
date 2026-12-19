// Atlas Craft Radar — Deep EU Website Contact Hunter v2
// Extracts real business emails (including Cloudflare data-cfemail, JSON-LD, mailto, EU legal pages),
// Instagram DM handles, WhatsApp links, Contact Forms, and detected craft niches.

const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const OBFUSCATED_EMAIL_RE = /([a-zA-Z0-9._%+-]+)\s*(?:\[at\]|\(at\)|\{at\}|\s+at\s+)\s*([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/gi;

const JUNK_EMAIL_DOMAINS = [
  'sentry.io', 'wixpress.com', 'example.com', 'domain.com', 'email.com',
  'yoursite.com', 'yourdomain.com', 'wordpress.org', 'w3.org', 'schema.org',
  'shopify.com', 'cloudflare.com', 'googleapis.com', 'gstatic.com', 'gravatar.com',
  'klaviyo.com', 'mailchimp.com', 'sendinblue.com', 'brevo.com', 'hubspot.com',
  'prestashop.com', 'woocommerce.com', 'squarespace.com', 'bigcommerce.com',
  'facebook.com', 'instagram.com', 'google.com', 'apple.com', 'stripe.com', 'paypal.com',
];

const JUNK_PREFIXES = ['noreply', 'no-reply', 'donotreply', 'mailer-daemon', 'postmaster', 'abuse', 'webmaster', 'security', 'privacy', 'dpo', 'rgpd', 'gdpr'];
const JUNK_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp', '.svg', '.gif', '.css', '.js', '.woff', '.ttf', '.ico'];

function decodeCloudflareEmail(hex) {
  try {
    const r = parseInt(hex.slice(0, 2), 16);
    let out = '';
    for (let n = 2; n < hex.length; n += 2) {
      const code = parseInt(hex.slice(n, n + 2), 16) ^ r;
      out += String.fromCharCode(code);
    }
    return out;
  } catch {
    return '';
  }
}

function decodeHtmlEntities(str) {
  return String(str || '')
    .replace(/&#64;|&#x40;|&commat;/gi, '@')
    .replace(/&#46;|&#x2e;|&period;/gi, '.')
    .replace(/%40/gi, '@')
    .replace(/\\u0040/gi, '@');
}

function extractEmailsFromHtml(html) {
  const found = [];
  if (!html) return found;

  // 1. Cloudflare protected emails (data-cfemail="...")
  for (const m of html.matchAll(/data-cfemail=["']([0-9a-fA-F]{6,})["']/g)) {
    const dec = decodeCloudflareEmail(m[1]);
    if (dec && dec.includes('@')) found.push(dec);
  }
  for (const m of html.matchAll(/\/cdn-cgi\/l\/email-protection#([0-9a-fA-F]{6,})/g)) {
    const dec = decodeCloudflareEmail(m[1]);
    if (dec && dec.includes('@')) found.push(dec);
  }

  // 2. JSON-LD structured data (<script type="application/ld+json">)
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    const block = m[1];
    for (const em of block.matchAll(/"email"\s*:\s*"([^"]+)"/gi)) {
      found.push(em[1].replace(/^mailto:/i, ''));
    }
  }

  // 3. Decoded HTML entities + mailto + plain regex + obfuscated [at]
  const decoded = decodeHtmlEntities(html);
  for (const m of decoded.matchAll(/mailto:([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/gi)) {
    found.push(m[1]);
  }
  const plain = decoded.match(EMAIL_RE) || [];
  found.push(...plain);
  for (const m of decoded.matchAll(OBFUSCATED_EMAIL_RE)) {
    found.push(`${m[1]}@${m[2]}`);
  }

  return found;
}

function cleanAndRankEmails(rawList, siteHost) {
  const hostRoot = (siteHost || '').replace(/^www\./i, '').toLowerCase();
  const seen = new Set();
  const valid = [];

  for (const raw of rawList) {
    const e = String(raw || '').trim().toLowerCase().replace(/^mailto:/i, '').replace(/^[.,;:'"<>()]+|[.,;:'"<>()]+$/g, '');
    if (!e || seen.has(e) || e.length > 80 || !e.includes('@')) continue;
    const [local, domain] = e.split('@');
    if (!local || !domain || !domain.includes('.')) continue;
    if (JUNK_EXTENSIONS.some((ext) => e.endsWith(ext))) continue;
    if (JUNK_EMAIL_DOMAINS.some((j) => domain === j || domain.endsWith(`.${j}`))) continue;
    if (local.includes('..') || /^\d{6,}$/.test(local)) continue;
    seen.add(e);
    valid.push(e);
  }

  const preferredPrefixes = ['wholesale', 'b2b', 'pro', 'buying', 'achat', 'achats', 'bonjour', 'contact', 'hello', 'info', 'sales', 'shop', 'boutique', 'store', 'service'];

  const scoreEmail = (em) => {
    const [local, domain] = em.split('@');
    let score = 50;
    if (hostRoot && (domain === hostRoot || domain.endsWith(`.${hostRoot}`) || hostRoot.includes(domain.split('.')[0]))) {
      score += 40; // Strongly prefer same-domain business email
    }
    const pIdx = preferredPrefixes.findIndex((p) => local === p || local.startsWith(`${p}.`) || local.startsWith(`${p}-`) || local.startsWith(p));
    if (pIdx !== -1) score += 25 - Math.min(20, pIdx);
    if (JUNK_PREFIXES.some((jp) => local.startsWith(jp))) score -= 60;
    return score;
  };

  valid.sort((a, b) => scoreEmail(b) - scoreEmail(a));
  return valid.filter((e) => !JUNK_PREFIXES.some((jp) => e.startsWith(jp))).slice(0, 6);
}

function extractMetaAndCrafts(html) {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const descMatch =
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i) ||
    html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i);
  const title = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim().slice(0, 120) : '';
  const description = descMatch ? descMatch[1].replace(/\s+/g, ' ').trim().slice(0, 220) : '';

  const textLow = `${title} ${description} ${html.slice(0, 45000)}`.toLowerCase();
  const craftChecks = [
    ['Lighting & Pendants', ['luminaire', 'suspension', 'lamp', 'lanterne', 'applique', 'lighting', 'pendant', 'lampe', 'lámpara']],
    ['Rugs & Textiles', ['tapis', 'berber', 'kilim', 'beni ourain', 'rug', 'carpet', 'teppich', 'alfombra', 'coussin', 'plaid']],
    ['Ceramics & Pottery', ['céramique', 'poterie', 'tamegroute', 'zellige', 'beldi', 'ceramic', 'pottery', 'keramik', 'cerámica']],
    ['Baskets & Straw Bags', ['panier', 'vannerie', 'cabas', 'osier', 'raphia', 'doum', 'basket', 'rattan', 'wicker', 'rotin']],
    ['Wooden Tableware & Trays', ['plateau', 'bois', 'vaisselle', 'art de la table', 'tableware', 'wooden tray', 'olive wood']],
    ['Mirrors & Wall Decor', ['miroir', 'mirror', 'spiegel', 'espejo', 'décoration murale', 'wall decor']],
    ['Furniture & Tables', ['mobilier', 'meuble', 'table basse', 'banc', 'tabouret', 'furniture', 'möbel', 'muebles']],
  ];
  const detectedCrafts = craftChecks
    .filter(([, kws]) => kws.some((k) => textLow.includes(k)))
    .map(([name]) => name);

  return { title, description, detectedCrafts };
}

function extractSocials(html) {
  let instagram = '';
  for (const m of html.matchAll(/https?:\/\/(?:www\.)?instagram\.com\/([a-zA-Z0-9._]{2,35})\/?/gi)) {
    const handle = m[1];
    if (!['p', 'reel', 'reels', 'explore', 'accounts', 'share', 'tv', 'stories'].includes(handle.toLowerCase())) {
      instagram = `https://www.instagram.com/${handle}/`;
      break;
    }
  }
  const waMatch = html.match(/https?:\/\/(?:api\.whatsapp\.com\/send\?phone=|wa\.me\/)\+?([0-9]{8,16})/i);
  const whatsapp = waMatch ? `+${waMatch[1]}` : '';
  return { instagram, whatsapp };
}

function discoverCandidatePages(html, baseUrl, origin) {
  const foundLinks = [];
  const patterns = /(contact|kontakt|contacto|contatti|mentions|legal|impressum|cgv|about|a-propos|qui-sommes|wholesale|trade|b2b|professionnel|klantenservice|aviso)/i;
  const ignorePatterns = /(\/product|\/produit|\/collection|\/categorie|\/category|\/cart|\/panier|\/blog|\/article|\.(jpg|png|pdf|css|js))/i;
  for (const m of html.matchAll(/href=["']([^"']+)["']/gi)) {
    const href = m[1];
    if (!href || href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('#') || href.startsWith('javascript:')) continue;
    if (ignorePatterns.test(href)) continue;
    if (!patterns.test(href)) continue;
    try {
      const resolved = new URL(href, baseUrl).toString();
      if (resolved.startsWith(origin) && !foundLinks.includes(resolved)) {
        foundLinks.push(resolved);
      }
    } catch {}
  }

  // Prioritize contact & EU legal imprint pages (where EU law mandates publishing a real email)
  const scoreLink = (u) => {
    const l = u.toLowerCase();
    if (l.includes('contact') || l.includes('kontakt') || l.includes('contacto') || l.includes('contatti')) return 1;
    if (l.includes('mentions') || l.includes('impressum') || l.includes('aviso') || l.includes('cgv') || l.includes('legal')) return 2;
    if (l.includes('wholesale') || l.includes('b2b') || l.includes('professionnel') || l.includes('trade')) return 3;
    return 4;
  };
  foundLinks.sort((a, b) => scoreLink(a) - scoreLink(b));

  const fallbacks = [
    `${origin}/contact`,
    `${origin}/pages/contact`,
    `${origin}/contact-us`,
    `${origin}/mentions-legales`,
    `${origin}/impressum`,
    `${origin}/contacto`,
    `${origin}/contatti`,
    `${origin}/cgv`,
  ];

  const merged = [...foundLinks];
  for (const fb of fallbacks) {
    if (!merged.includes(fb)) merged.push(fb);
  }
  return merged.slice(0, 6);
}

async function fetchHtml(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);
  try {
    const resp = await fetch(url, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml',
        'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8,de;q=0.7,es;q=0.6',
      },
    });
    if (!resp.ok) return '';
    const text = await resp.text();
    return text.slice(0, 320000);
  } catch {
    return '';
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ detail: 'Method not allowed' });
  let { website = '' } = req.body || {};
  website = String(website).trim();
  if (!website) return res.status(400).json({ detail: 'Website URL is required.' });
  if (!/^https?:\/\//i.test(website)) website = `https://${website}`;

  let parsed;
  try {
    parsed = new URL(website);
  } catch {
    return res.status(400).json({ detail: 'Invalid website URL.' });
  }
  const origin = parsed.origin;
  const host = parsed.hostname;

  const homeHtml = await fetchHtml(website);
  const emailsRaw = [];
  let instagram = '';
  let whatsapp = '';
  let contactUrl = '';
  let meta = { title: '', description: '', detectedCrafts: [] };
  let pagesScanned = homeHtml ? 1 : 0;

  if (homeHtml) {
    meta = extractMetaAndCrafts(homeHtml);
    emailsRaw.push(...extractEmailsFromHtml(homeHtml));
    const soc = extractSocials(homeHtml);
    instagram = soc.instagram;
    whatsapp = soc.whatsapp;
  }

  const candidatePages = discoverCandidatePages(homeHtml || '', website, origin);
  contactUrl = candidatePages.find((u) => /(contact|kontakt|contacto|contatti)/i.test(u)) || candidatePages[0] || website;

  // Always check top contact / EU legal pages in parallel if we don't have a same-domain email OR Instagram yet
  const initialRanked = cleanAndRankEmails(emailsRaw, host);
  if (initialRanked.length === 0 || !instagram) {
    const pages = await Promise.all(candidatePages.map((u) => fetchHtml(u)));
    for (let i = 0; i < pages.length; i++) {
      const html = pages[i];
      if (!html) continue;
      pagesScanned++;
      emailsRaw.push(...extractEmailsFromHtml(html));
      if (!instagram || !whatsapp) {
        const soc = extractSocials(html);
        if (!instagram && soc.instagram) instagram = soc.instagram;
        if (!whatsapp && soc.whatsapp) whatsapp = soc.whatsapp;
      }
      if (meta.detectedCrafts.length === 0) {
        const subMeta = extractMetaAndCrafts(html);
        if (subMeta.detectedCrafts.length > 0) meta.detectedCrafts = subMeta.detectedCrafts;
      }
    }
  }

  const emails = cleanAndRankEmails(emailsRaw, host);
  const hostRoot = host.replace(/^www\./i, '').toLowerCase();
  const topEmail = emails[0] || '';
  const confidence = !topEmail
    ? 'none'
    : topEmail.endsWith(`@${hostRoot}`) || topEmail.includes(`@${hostRoot.split('.')[0]}.`)
    ? 'verified_domain'
    : 'verified_public';

  return res.status(200).json({
    website,
    email: topEmail,
    all_emails: emails,
    email_confidence: confidence,
    instagram,
    whatsapp,
    contact_url: contactUrl,
    site_title: meta.title,
    site_description: meta.description,
    detected_crafts: meta.detectedCrafts,
    pages_scanned: pagesScanned,
  });
}
