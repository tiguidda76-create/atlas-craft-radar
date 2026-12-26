import { CONFIG } from './config.js';

const PLACES_TEXT_SEARCH_URL = 'https://places.googleapis.com/v1/places:searchText';
const PLACES_FIELD_MASK =
  'places.id,places.displayName,places.formattedAddress,places.websiteUri,places.internationalPhoneNumber,places.rating,places.userRatingCount,places.googleMapsUri,places.primaryTypeDisplayName';

// Block big-box chains & franchises — only target real independent boutiques, concept stores & designers
const BLOCKED_CHAINS = [
  'ikea', 'zara home', 'maisons du monde', 'h&m home', 'leroy merlin', 'castorama',
  'conforama', 'but ', 'alinea', 'gifi', 'action', 'primark', 'casa ', 'hema',
  'flying tiger', 'sostrene grene', 'søstrene grene', 'habitat', 'boconcept',
  'westwing', 'la redoute', 'fnac', 'carrefour', 'auchan', 'el corte ingles',
  'el corte inglés', 'tk maxx', 'tj maxx', 'john lewis', 'dunelm', 'argos',
  'b&q', 'homebase', 'wayfair', 'amazon', 'jysk', 'xxxlutz', 'poco', 'roller',
  'obi ', 'bauhaus', 'hornbach', 'depot ', 'nanu-nana', 'butlers', 'xenos', 'blokker',
  'kwantum', 'leen bakker', 'karwei', 'gamma ', 'praxis', 'coin casa', 'kasanova',
];

const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const OBFUSCATED_EMAIL_RE = /([a-zA-Z0-9._%+-]+)\s*(?:\[at\]|\(at\)|\{at\}|\s+at\s+)\s*([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/gi;

const JUNK_EMAIL_DOMAINS = [
  'sentry.io', 'wixpress.com', 'example.com', 'exemple.com', 'exemple.fr', 'domain.com', 'domaine.com',
  'email.com', 'info.com', 'test.com', 'placeholder.com', 'relume.io',
  'yoursite.com', 'yourdomain.com', 'wordpress.org', 'w3.org', 'schema.org',
  'shopify.com', 'cloudflare.com', 'googleapis.com', 'gstatic.com', 'gravatar.com',
  'klaviyo.com', 'mailchimp.com', 'sendinblue.com', 'brevo.com', 'hubspot.com',
  'prestashop.com', 'woocommerce.com', 'squarespace.com', 'bigcommerce.com',
  'facebook.com', 'instagram.com', 'google.com', 'apple.com', 'stripe.com', 'paypal.com',
  'wix.com', 'webflow.io', 'squarespace-cdn.com', 'godaddy.com', 'ionos.com', 'ovh.net',
];

const JUNK_PREFIXES = [
  'noreply', 'no-reply', 'donotreply', 'mailer-daemon', 'postmaster', 'abuse',
  'webmaster', 'security', 'privacy', 'dpo', 'rgpd', 'gdpr', 'support-bot', 'bounce',
  'exercervosdroits', 'donneespersonnelles', 'donnees', 'datenschutz', 'legal',
  'juridique', 'compliance', 'unsubscribe', 'optout', 'jobs', 'recrutement', 'careers', 'rh',
  'utilisateur', 'yourname', 'name',
];
const JUNK_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp', '.svg', '.gif', '.css', '.js', '.woff', '.ttf', '.ico', '.pdf'];

export function isBlockedChain(name, website = '') {
  const hay = ` ${String(name || '').toLowerCase()} ${String(website || '').toLowerCase()} `;
  return BLOCKED_CHAINS.some((chain) => hay.includes(chain));
}

export function inferCraftCategories(text) {
  const low = String(text || '').toLowerCase();
  const rules = [
    ['Rugs & Textiles', ['rug', 'carpet', 'kilim', 'berber', 'tapis', 'teppich', 'alfombra', 'textile', 'linen']],
    ['Ceramics & Pottery', ['ceramic', 'pottery', 'tamegroute', 'zellige', 'céramique', 'keramik', 'cerámica', 'tableware', 'vaisselle']],
    ['Lighting & Pendants', ['lamp', 'light', 'lantern', 'luminaire', 'lámpara', 'lampe', 'brass', 'raffia', 'pendant']],
    ['Baskets & Straw Bags', ['basket', 'straw', 'wicker', 'rattan', 'vannerie', 'panier', 'capazo', 'palm', 'doum']],
    ['Wooden Tableware & Trays', ['wood', 'olive', 'tray', 'bowl', 'bois', 'madera']],
    ['Furniture & Tables', ['furniture', 'mobilier', 'möbel', 'muebles', 'table', 'chair', 'bench', 'stool']],
    ['Mirrors & Wall Decor', ['mirror', 'miroir', 'spiegel', 'wall', 'decor', 'concept store', 'homeware', 'interior', 'boutique']],
  ];
  const cats = [];
  for (const [cat, kws] of rules) {
    if (kws.some((kw) => low.includes(kw))) cats.push(cat);
  }
  return cats.length ? cats.slice(0, 3) : ['Lighting & Pendants', 'Wooden Tableware & Trays', 'Mirrors & Wall Decor'];
}

export async function searchGooglePlaces(market, pageSize = 20) {
  if (!CONFIG.googleMapsApiKey) {
    throw new Error('GOOGLE_MAPS_API_KEY is missing. Set it in outreach-autopilot/.env or atlas-craft-radar/backend/.env');
  }

  const resp = await fetch(PLACES_TEXT_SEARCH_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': CONFIG.googleMapsApiKey,
      'X-Goog-FieldMask': PLACES_FIELD_MASK,
      'X-Goog-Maps-Solution-ID': 'gmp_git_agentskills_v1',
    },
    body: JSON.stringify({
      textQuery: market.query,
      pageSize: Math.min(20, Math.max(1, pageSize)),
      languageCode: market.lang || 'en',
      regionCode: market.code,
    }),
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`Google Places HTTP ${resp.status}: ${errText.slice(0, 180)}`);
  }

  const data = await resp.json();
  return (data.places || [])
    .map((p) => {
      const name = p.displayName?.text || '';
      const website = p.websiteUri || '';
      const phone = p.internationalPhoneNumber || '';
      return {
        place_id: p.id || '',
        name,
        address: p.formattedAddress || '',
        country: market.country,
        country_code: market.code,
        language: market.lang,
        primary_type: p.primaryTypeDisplayName?.text || 'Home Decor Boutique',
        website,
        phone,
        rating: p.rating ?? null,
        user_rating_count: p.userRatingCount || 0,
        google_maps_uri: p.googleMapsUri || '',
        suggested_categories: inferCraftCategories(`${name} ${p.primaryTypeDisplayName?.text || ''} ${market.query}`),
      };
    })
    .filter((p) => p.name && !isBlockedChain(p.name, p.website));
}

function decodeCloudflareEmail(hex) {
  try {
    const r = parseInt(hex.slice(0, 2), 16);
    let out = '';
    for (let n = 2; n < hex.length; n += 2) {
      out += String.fromCharCode(parseInt(hex.slice(n, n + 2), 16) ^ r);
    }
    return out;
  } catch {
    return '';
  }
}

function decodeHtmlEntities(str) {
  return String(str || '')
    .replace(/\\u002520|%20|\\u003c|\\u003e|\\u0022/gi, ' ')
    .replace(/&#64;|&#x40;|&commat;/gi, '@')
    .replace(/&#46;|&#x2e;|&period;/gi, '.')
    .replace(/%40/gi, '@')
    .replace(/\\u0040/gi, '@');
}

function extractEmailsFromHtml(html) {
  const found = [];
  if (!html) return found;

  for (const m of html.matchAll(/data-cfemail=["']([0-9a-fA-F]{6,})["']/g)) {
    const dec = decodeCloudflareEmail(m[1]);
    if (dec && dec.includes('@')) found.push(dec);
  }
  for (const m of html.matchAll(/\/cdn-cgi\/l\/email-protection#([0-9a-fA-F]{6,})/g)) {
    const dec = decodeCloudflareEmail(m[1]);
    if (dec && dec.includes('@')) found.push(dec);
  }
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    for (const em of m[1].matchAll(/"email"\s*:\s*"([^"]+)"/gi)) {
      found.push(em[1].replace(/^mailto:/i, ''));
    }
  }
  const decoded = decodeHtmlEntities(html);
  for (const m of decoded.matchAll(/mailto:([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/gi)) {
    found.push(m[1]);
  }
  found.push(...(decoded.match(EMAIL_RE) || []));
  for (const m of decoded.matchAll(OBFUSCATED_EMAIL_RE)) {
    found.push(`${m[1]}@${m[2]}`);
  }
  return found;
}

function extractWhatsappFromHtml(html) {
  if (!html) return '';
  const patterns = [
    /https?:\/\/(?:wa\.me|api\.whatsapp\.com\/send\?phone=)\/?(\+?\d{9,15})/i,
    /whatsapp:\/\/send\?phone=(\+?\d{9,15})/i,
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m && m[1]) return m[1].replace(/\D/g, '');
  }
  return '';
}

function cleanAndRankEmails(rawList, siteHost) {
  const hostRoot = (siteHost || '').replace(/^www\./i, '').toLowerCase();
  const seen = new Set();
  const valid = [];

  for (const raw of rawList) {
    let e = String(raw || '').trim().toLowerCase().replace(/^mailto:/i, '').replace(/^[.,;:'"<>()]+|[.,;:'"<>()]+$/g, '');
    e = e.replace(/^(?:u002520|u0020|2520|20)(?=[a-z])/i, '');
    if (!e || seen.has(e) || e.length > 80 || !e.includes('@')) continue;
    const [local, domain] = e.split('@');
    if (!local || !domain || !domain.includes('.')) continue;
    if (/^u00[0-9a-f]{2}/i.test(local)) continue;
    if (JUNK_EXTENSIONS.some((ext) => e.endsWith(ext))) continue;
    if (JUNK_EMAIL_DOMAINS.some((j) => domain === j || domain.endsWith(`.${j}`))) continue;
    if (local.includes('..') || /^\d{6,}$/.test(local)) continue;
    if (JUNK_PREFIXES.some((jp) => local.startsWith(jp))) continue;
    seen.add(e);
    valid.push(e);
  }

  const preferredPrefixes = ['wholesale', 'b2b', 'pro', 'buying', 'achat', 'achats', 'bonjour', 'contact', 'hello', 'info', 'sales', 'shop', 'boutique', 'store'];
  valid.sort((a, b) => {
    const score = (em) => {
      const [local, domain] = em.split('@');
      let s = 50;
      if (hostRoot && (domain === hostRoot || domain.endsWith(`.${hostRoot}`) || hostRoot.includes(domain.split('.')[0]))) s += 40;
      const idx = preferredPrefixes.findIndex((p) => local === p || local.startsWith(`${p}.`) || local.startsWith(`${p}-`));
      if (idx !== -1) s += 25 - Math.min(20, idx);
      return s;
    };
    return score(b) - score(a);
  });

  return valid.slice(0, 4);
}

async function fetchHtml(url, timeoutMs = 6500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
      },
    });
    if (!res.ok) return '';
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('text/html') && !ct.includes('application/xhtml')) return '';
    return (await res.text()).slice(0, 350000);
  } catch {
    return '';
  } finally {
    clearTimeout(timer);
  }
}

export async function enrichWebsite(websiteUrl) {
  if (!websiteUrl) return { email: '', emails: [], whatsappNumber: '' };
  let base;
  try {
    base = new URL(websiteUrl.startsWith('http') ? websiteUrl : `https://${websiteUrl}`);
  } catch {
    return { email: '', emails: [], whatsappNumber: '' };
  }

  const rawEmails = [];
  let waNumber = '';

  const homeHtml = await fetchHtml(base.href);
  if (homeHtml) {
    rawEmails.push(...extractEmailsFromHtml(homeHtml));
    waNumber = extractWhatsappFromHtml(homeHtml);
  }

  let ranked = cleanAndRankEmails(rawEmails, base.hostname);

  // If no email on homepage, probe standard EU contact & legal pages in parallel
  if (!ranked.length || !waNumber) {
    const subPaths = ['/contact', '/contact-us', '/pages/contact', '/mentions-legales', '/impressum', '/aviso-legal', '/contacto', '/contatti'];
    const subHtmls = await Promise.all(subPaths.slice(0, 5).map((p) => fetchHtml(`${base.origin}${p}`, 5000)));
    for (const h of subHtmls) {
      if (!h) continue;
      rawEmails.push(...extractEmailsFromHtml(h));
      if (!waNumber) waNumber = extractWhatsappFromHtml(h);
    }
    ranked = cleanAndRankEmails(rawEmails, base.hostname);
  }

  return {
    email: ranked[0] || '',
    emails: ranked,
    whatsappNumber: waNumber,
  };
}

export function normalizePhoneDigits(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 9 || digits.length > 15) return '';
  return digits;
}

// Heuristic: prioritize mobile numbers for WhatsApp checks (Baileys will also verify onWhatsApp() before sending!)
export function looksLikeEuMobile(digits) {
  if (!digits) return false;
  return (
    /^33[67]\d{8}$/.test(digits) ||      // France mobile
    /^34[67]\d{8}$/.test(digits) ||      // Spain mobile
    /^491[567]\d{8,9}$/.test(digits) ||  // Germany mobile
    /^324\d{8}$/.test(digits) ||         // Belgium mobile
    /^417[5-9]\d{7}$/.test(digits) ||    // Switzerland mobile
    /^316\d{8}$/.test(digits) ||         // Netherlands mobile
    /^393\d{8,9}$/.test(digits) ||       // Italy mobile
    /^3519\d{8}$/.test(digits) ||        // Portugal mobile
    /^447\d{9}$/.test(digits) ||         // UK mobile
    /^436\d{8,10}$/.test(digits)         // Austria mobile
  );
}
