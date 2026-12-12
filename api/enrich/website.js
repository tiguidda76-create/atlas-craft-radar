const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const JUNK_EMAIL_DOMAINS = [
  'sentry.io', 'wixpress.com', 'example.com', 'domain.com', 'email.com',
  'yoursite.com', 'yourdomain.com', 'wordpress.org', 'w3.org', 'schema.org',
  'shopify.com', 'cloudflare.com', 'googleapis.com', 'gstatic.com',
];
const JUNK_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp', '.svg', '.gif', '.css', '.js'];

function cleanEmails(rawList) {
  const seen = new Set();
  const valid = [];
  for (const raw of rawList) {
    const e = raw.trim().toLowerCase().replace(/^[.,;:'"]+|[.,;:'"]+$/g, '');
    if (!e || seen.has(e) || e.length > 80) continue;
    if (JUNK_EXTENSIONS.some((ext) => e.endsWith(ext))) continue;
    const domain = e.split('@')[1] || '';
    if (JUNK_EMAIL_DOMAINS.some((j) => domain.includes(j))) continue;
    seen.add(e);
    valid.push(e);
  }
  const priority = ['wholesale', 'b2b', 'pro', 'bonjour', 'contact', 'hello', 'info', 'sales', 'shop', 'boutique'];
  valid.sort((a, b) => {
    const pa = priority.findIndex((p) => a.startsWith(p));
    const pb = priority.findIndex((p) => b.startsWith(p));
    return (pa === -1 ? 99 : pa) - (pb === -1 ? 99 : pb);
  });
  return valid.slice(0, 5);
}

function extractMeta(html) {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const descMatch =
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i);
  const title = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim().slice(0, 120) : '';
  const description = descMatch ? descMatch[1].replace(/\s+/g, ' ').trim().slice(0, 220) : '';
  return { title, description };
}

function extractSocials(html) {
  const igMatch = html.match(/https?:\/\/(?:www\.)?instagram\.com\/([a-zA-Z0-9._]{2,35})\/?/i);
  const waMatch = html.match(/https?:\/\/(?:api\.whatsapp\.com\/send\?phone=|wa\.me\/)([0-9]{8,16})/i);
  let instagram = '';
  if (igMatch && !['p', 'reel', 'explore', 'accounts', 'share'].includes(igMatch[1].toLowerCase())) {
    instagram = `https://www.instagram.com/${igMatch[1]}/`;
  }
  const whatsapp = waMatch ? `+${waMatch[1]}` : '';
  return { instagram, whatsapp };
}

function findContactLink(html, baseUrl) {
  const linkRe = /href=["']([^"']*(?:contact|kontakt|contacto|contatti|about|propos|mentions|impressum)[^"']*)["']/gi;
  let m;
  while ((m = linkRe.exec(html)) !== null) {
    const href = m[1];
    if (href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('#')) continue;
    try {
      const resolved = new URL(href, baseUrl).toString();
      if (resolved.startsWith('http')) return resolved;
    } catch {}
  }
  return '';
}

async function fetchHtml(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6500);
  try {
    const resp = await fetch(url, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    if (!resp.ok) return '';
    const text = await resp.text();
    return text.slice(0, 250000);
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

  let origin = '';
  try {
    origin = new URL(website).origin;
  } catch {
    return res.status(400).json({ detail: 'Invalid website URL.' });
  }

  const homeHtml = await fetchHtml(website);
  const emailsRaw = [];
  let instagram = '';
  let whatsapp = '';
  let contactUrl = '';
  let meta = { title: '', description: '' };

  if (homeHtml) {
    meta = extractMeta(homeHtml);
    const mailtoMatches = [...homeHtml.matchAll(/mailto:([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/gi)].map((x) => x[1]);
    emailsRaw.push(...mailtoMatches, ...(homeHtml.match(EMAIL_RE) || []));
    const soc = extractSocials(homeHtml);
    instagram = soc.instagram;
    whatsapp = soc.whatsapp;
    contactUrl = findContactLink(homeHtml, website);
  }

  // If no email yet on homepage, probe contact page + common EU contact routes in parallel
  if (cleanEmails(emailsRaw).length === 0) {
    const candidates = Array.from(
      new Set([
        contactUrl,
        `${origin}/contact`,
        `${origin}/pages/contact`,
        `${origin}/contact-us`,
        `${origin}/mentions-legales`,
        `${origin}/impressum`,
      ].filter(Boolean))
    ).slice(0, 4);

    const pages = await Promise.all(candidates.map((u) => fetchHtml(u)));
    for (let i = 0; i < pages.length; i++) {
      const html = pages[i];
      if (!html) continue;
      if (!contactUrl && html.length > 500) contactUrl = candidates[i];
      const mailtos = [...html.matchAll(/mailto:([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/gi)].map((x) => x[1]);
      emailsRaw.push(...mailtos, ...(html.match(EMAIL_RE) || []));
      if (!instagram || !whatsapp) {
        const soc = extractSocials(html);
        if (!instagram && soc.instagram) instagram = soc.instagram;
        if (!whatsapp && soc.whatsapp) whatsapp = soc.whatsapp;
      }
    }
  }

  const emails = cleanEmails(emailsRaw);

  return res.status(200).json({
    website,
    email: emails[0] || '',
    all_emails: emails,
    instagram,
    whatsapp,
    contact_url: contactUrl || website,
    site_title: meta.title,
    site_description: meta.description,
  });
}
