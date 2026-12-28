const CITY_MAP = [
  { key: 'paris', city: 'Paris', country: 'France', code: 'FR', lang: 'fr' },
  { key: 'marseille', city: 'Marseille', country: 'France', code: 'FR', lang: 'fr' },
  { key: 'lyon', city: 'Lyon', country: 'France', code: 'FR', lang: 'fr' },
  { key: 'bordeaux', city: 'Bordeaux', country: 'France', code: 'FR', lang: 'fr' },
  { key: 'london', city: 'London', country: 'United Kingdom', code: 'GB', lang: 'en' },
  { key: 'amsterdam', city: 'Amsterdam', country: 'Netherlands', code: 'NL', lang: 'nl' },
  { key: 'antwerp', city: 'Antwerp', country: 'Belgium', code: 'BE', lang: 'nl' },
  { key: 'brussels', city: 'Brussels', country: 'Belgium', code: 'BE', lang: 'fr' },
  { key: 'berlin', city: 'Berlin', country: 'Germany', code: 'DE', lang: 'de' },
  { key: 'munich', city: 'Munich', country: 'Germany', code: 'DE', lang: 'de' },
  { key: 'barcelona', city: 'Barcelona', country: 'Spain', code: 'ES', lang: 'es' },
  { key: 'madrid', city: 'Madrid', country: 'Spain', code: 'ES', lang: 'es' },
  { key: 'rome', city: 'Rome', country: 'Italy', code: 'IT', lang: 'it' },
  { key: 'milan', city: 'Milan', country: 'Italy', code: 'IT', lang: 'it' },
  { key: 'copenhagen', city: 'Copenhagen', country: 'Denmark', code: 'DK', lang: 'en' },
  { key: 'stockholm', city: 'Stockholm', country: 'Sweden', code: 'SE', lang: 'en' },
  { key: 'zurich', city: 'Zurich', country: 'Switzerland', code: 'CH', lang: 'de' },
  { key: 'lisbon', city: 'Lisbon', country: 'Portugal', code: 'PT', lang: 'en' },
];

const COUNTRY_NAMES = [
  'France', 'United Kingdom', 'Netherlands', 'Belgium', 'Germany',
  'Spain', 'Italy', 'Denmark', 'Sweden', 'Switzerland', 'Portugal',
];

const CATEGORIES = [
  { name: 'Wooden Tableware & Trays', kws: ['wood', 'tray', 'platter', 'bois', 'plateau', 'tableware', 'zellige'] },
  { name: 'Furniture & Tables', kws: ['furniture', 'table', 'bench', 'stool', 'banc', 'tabouret', 'mobilier'] },
  { name: 'Lighting & Pendants', kws: ['lamp', 'light', 'pendant', 'suspension', 'luminaire', 'sconce', 'lantern'] },
  { name: 'Baskets & Straw Bags', kws: ['basket', 'bag', 'tote', 'straw', 'cabas', 'panier', 'vannerie', 'couffin'] },
  { name: 'Mirrors & Wall Decor', kws: ['mirror', 'miroir', 'wall', 'mural', 'raffia', 'sunburst'] },
  { name: 'Ceramics & Pottery', kws: ['ceramic', 'pottery', 'glass', 'beldi', 'céramique', 'tamegroute'] },
  { name: 'Rugs & Textiles', kws: ['rug', 'carpet', 'kilim', 'berber', 'tapis', 'plaid', 'throw', 'textile'] },
  { name: 'Home Decor & Objects', kws: ['brass', 'decor', 'object', 'laiton', 'box'] },
];

function orchestrateReply(message, ctx = {}) {
  const low = String(message || '').toLowerCase();
  const totalProspects = ctx.totalProspects ?? 59;
  const untouchedCount = ctx.untouchedCount ?? 59;
  const missingEmailCount = ctx.missingEmailCount ?? 40;
  const catalogueCount = ctx.catalogueCount ?? 150;
  const actions = [];

  const matchedCity = CITY_MAP.find((c) => low.includes(c.key));
  const matchedCountry =
    COUNTRY_NAMES.find((c) => low.includes(c.toLowerCase())) ||
    (low.includes('uk') || low.includes('britain') ? 'United Kingdom' : matchedCity?.country || '');
  const matchedCat = CATEGORIES.find((cat) => cat.kws.some((k) => low.includes(k)));

  // 1. Theme toggle
  if (low.includes('light mode') || low.includes('clair') || low.includes('white theme')) {
    actions.push({ type: 'set_theme', value: 'light', label: 'Switch to Light Mode' });
    return {
      reply: 'Done! Switched Atlas Craft Pulse to **Light Mode (Clair)**.',
      actions,
    };
  }
  if (low.includes('dark mode') || low.includes('sombre')) {
    actions.push({ type: 'set_theme', value: 'dark', label: 'Switch to Dark Mode' });
    return {
      reply: 'Done! Switched Atlas Craft Pulse back to **Dark Mode**.',
      actions,
    };
  }

  // 2. Live Places Scan trigger
  if (/(scan|hunt|search|find.*boutique|find.*shop|find.*wholesaler|chasser)/.test(low) && !low.includes('email')) {
    const cityObj = matchedCity || { city: 'Paris', country: 'France', code: 'FR', lang: 'fr' };
    let nicheId = 'concept';
    if (low.includes('wholesaler') || low.includes('grossiste')) nicheId = 'wholesale';
    else if (low.includes('moroccan') || low.includes('maroc')) nicheId = 'moroccan';
    else if (low.includes('rug') || low.includes('tapis')) nicheId = 'rugs';
    else if (low.includes('ceramic') || low.includes('céramique')) nicheId = 'ceramics';
    else if (low.includes('all niche')) nicheId = 'all';

    actions.push({
      type: 'run_scan',
      city: low.includes('all cit') || low.includes('all eu') ? 'All EU Cities' : cityObj.city,
      nicheId,
      label: `Live Scan: ${cityObj.city} (${nicheId})`,
    });
    return {
      reply: `Launching **Live Places Scanner** for **${low.includes('all cit') ? 'All 18 EU Cities' : cityObj.city}** (${nicheId} niche). Results will stay pinned in your triage queue until you save them to CRM!`,
      actions,
    };
  }

  // 2.5. Agent Swarm Orchestrator
  if (low.includes('orchestrat') || low.includes('agent swarm') || low.includes('mission') || low.includes('blitz') || low.includes('discovery box')) {
    actions.push({ type: 'navigate', tab: 'swarm', label: 'Open Swarm Orchestrator (5 Agents)' });
    return {
      reply:
        'Opened the **Atlas Swarm Orchestrator**! Pick a 1-click mission (**EU City Live Blitz**, **CRM Enrichment Swarm**, **Made-to-Order Sourcing Campaign**, or **Hot Visitors & Follow-Up Closer**) and click **Launch Agent Swarm** to run Scout → Hunter Swarm → Craft Curator → Multilingual Pitch Writer → Closer automatically.',
      actions,
    };
  }

  // 3. Pitch Swarm trigger
  if (low.includes('pitch swarm') || low.includes('launch swarm') || low.includes('start pitching') || low.includes('swarm pitch')) {
    actions.push({
      type: 'launch_pitch_swarm',
      country: matchedCountry || 'All',
      label: `Launch Pitch Swarm (${matchedCountry || 'All EU'})`,
    });
    return {
      reply: `Opening **10X Pitch Swarm** for **${matchedCountry || 'All European'}** prospects! Each lead will auto-hunt its public email & Instagram and let you send 1-click Gmail / WhatsApp / IG DM pitches.`,
      actions,
    };
  }

  // 4. Find / Enrich Emails
  if (low.includes('email') && (low.includes('find') || low.includes('enrich') || low.includes('missing') || low.includes('swarm'))) {
    actions.push({ type: 'navigate', tab: 'prospects', country: matchedCountry || 'All', label: 'Open EU Prospects CRM' });
    return {
      reply: `You currently have **${missingEmailCount}** prospects without an email yet. I've opened **EU Prospects**${matchedCountry ? ` filtered to **${matchedCountry}**` : ''}—click **⚡ Swarm Find Emails** at the top right to crawl their websites and fill in Emails & Instagram handles automatically!`,
      actions,
    };
  }

  // 5. Billing / Invoice / Quote
  if (/(invoice|facture|devis|proforma|billing|rib|swift|tva|tax)/.test(low)) {
    actions.push({ type: 'navigate', tab: 'billing', label: 'Open Billing & Factures' });
    return {
      reply:
        'Opened **Billing & Factures**! Your Auto-Entrepreneur Hassan Tiguidda profile (**ICE 1161674000043**, **0% TVA under Art 91-II-1° CGI**) is pre-loaded. Click **+ New Quote / Invoice** to pick crafts straight from your 150-piece catalogue and print a legal PDF with your wire details.',
      actions,
    };
  }

  // 6. Catalogue browsing / curation / editing
  if (/(edit catalogue|add article|remove article|delete article|upload photo)/.test(low)) {
    actions.push({ type: 'navigate', tab: 'manage_catalogue', label: 'Open Edit Catalogue (+/-)' });
    return {
      reply:
        'Opened **Edit Catalogue (`+/-`)** where you can add new craft articles with photos, adjust EUR prices or categories, remove discontinued pieces, and click **Publish Live to Website** (locally) to sync `marrakech-collective-catalogue.vercel.app`.',
      actions,
    };
  }

  if (matchedCat || /(catalogue|starter pack|bundle|curate|lookbook|pieces|products)/.test(low)) {
    const targetCat = matchedCat ? matchedCat.name : 'All';
    actions.push({
      type: 'open_catalogue',
      category: targetCat,
      autoSelectCount: low.includes('pack') || low.includes('bundle') || low.includes('curate') ? 6 : 0,
      label: `Open Catalogue: ${targetCat}`,
    });
    return {
      reply:
        `Opened **Craft Catalogue** filtered to **${targetCat}** (out of ${catalogueCount} handcrafted Marrakech pieces).` +
        (low.includes('pack') || low.includes('bundle') || low.includes('curate')
          ? ' I also pre-selected 6 top pieces into your **PDF Lookbook** so you can export or attach them to your next pitch immediately!'
          : ' Select any pieces to generate a custom client PDF Lookbook or share your live public website (`https://marrakech-collective-catalogue.vercel.app`).'),
      actions,
    };
  }

  // 7. Shipping / Logistics / Customs
  if (/(ship|dhl|fedex|pallet|customs|hs code|douane|livraison|transport|eur\.1)/.test(low)) {
    actions.push({ type: 'navigate', tab: 'guide', label: 'Open Export Guide' });
    return {
      reply:
        '**Marrakech → Europe Export Cheat Sheet:**\n' +
        '• **Production Lead Time:** Made to order by partner artisans (typically 2–3+ weeks depending on designs & volume).\n' +
        '• **Medium Air Shipments (1–30 kg):** DHL Express / FedEx Priority (quoted per order).\n' +
        '• **30 kg – Pallet (Wholesale Bulk):** Road groupage via Tangier Med → Algeciras / Marseille / Paris / Benelux (7–12 days).\n' +
        '• **Key HS Codes:** Wooden trays `4419.90` · Doum baskets `4602.19` · Lamps `9405.19` · Ceramics `6912.00` · Rugs `5701.10`.\n' +
        '• **Duty-Free EU:** Orders > €6,000 qualify for 0% customs duty with an **EUR.1 Certificate**.',
      actions,
    };
  }

  // 8. Filter Prospects by country or wholesalers
  if (matchedCountry || low.includes('wholesaler') || low.includes('prospect') || low.includes('crm') || low.includes('client')) {
    actions.push({
      type: 'navigate',
      tab: 'prospects',
      country: matchedCountry || 'All',
      label: `View Prospects (${matchedCountry || 'All EU'})`,
    });
    return {
      reply: `Switched to **EU Prospects CRM**${matchedCountry ? ` filtered to **${matchedCountry}**` : ''}. You can click **⚡ Swarm Find Emails** to enrich missing contacts or **⚡ Pitch Swarm** to start sending pitches immediately.`,
      actions,
    };
  }

  // 9. Public Catalogue Website
  if (low.includes('public') || low.includes('website') || low.includes('guest')) {
    actions.push({
      type: 'open_url',
      url: 'https://marrakech-collective-catalogue.vercel.app',
      label: 'Open Public Catalogue Website ↗',
    });
    return {
      reply:
        'Your public B2B reference catalogue website is live at **https://marrakech-collective-catalogue.vercel.app** (EN/FR/DE/ES, 165 reference pieces, interactive Made-to-Order Quote Bag connected to your WhatsApp `+212 632 155 430` and Gmail `tiguidda76@gmail.com`).',
      actions,
    };
  }

  // 10. Daily Briefing / Strategy ("What should I do today?")
  actions.push(
    { type: 'navigate', tab: 'prospects', country: 'France', label: '1. Review France Leads' },
    { type: 'launch_pitch_swarm', country: 'France', label: '2. Launch Pitch Swarm' },
    { type: 'run_scan', city: 'Lyon', nicheId: 'concept', label: '3. Scan Lyon Boutiques' }
  );
  return {
    reply:
      `**Atlas Copilot Daily Action Plan (${totalProspects} EU Prospects · ${catalogueCount} Craft Cards):**\n\n` +
      `1. **Quick Wins (${untouchedCount} fresh leads):** Open **EU Prospects** and run **⚡ Swarm Find Emails** on France or UK boutiques, then fire off 10 pitches with **⚡ Pitch Swarm** (your public catalogue link is already included!).\n` +
      `2. **Expand Pipeline:** Scan 1 fresh European city today (e.g., *Lyon*, *Amsterdam*, or *Copenhagen*) in **Live Places Scanner**—results stay pinned until you save them.\n` +
      `3. **Close Fast:** Whenever a buyer replies, paste their message in **AI Team → Hermes IA** or generate a EUR **Facture Proforma** in **Billing / Factures**.\n\n` +
      `Ask me anything or tell me what to run (e.g., *"Scan Berlin ceramics"*, *"Show lighting pieces"*, *"Open billing"*).`,
    actions,
  };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ detail: 'Method not allowed' });
  const { message = '', context = {} } = req.body || {};
  if (!String(message).trim()) return res.status(400).json({ detail: 'Message is required.' });

  const orchestrated = orchestrateReply(message, context);
  return res.status(200).json(orchestrated);
}
