// Cloned & adapted from Radar Pulse (radar-reputation-backend) for The Marrakech Collective EU Craft B2B

const CORPORATE_CHAIN_REGEX =
  /\b(ikea|zara\s*home|maisons\s*du\s*monde|h&m\s*home|leroy\s*merlin|conforama|castorama|bricorama|bricomarch[eé]|habitat|carrefour|auchan|leclerc|intermarch[eé]|monoprix|galeries\s*lafayette|printemps|fnac|darty|action|gifi|centrakor|la\s*foir'?fouille|stokomani|flying\s*tiger|sostrene\s*grene|søstrene\s*grene|jysk|tk\s*maxx|tj\s*maxx|westwing|wayfair|amazon|john\s*lewis|dunelm|b&q|argos|marks\s*&\s*spencer|primark|el\s*corte\s*ingl[eé]s|bijenkorf|hema|xenos|kwantum|leen\s*bakker|casa\s*shops?|kave\s*home|boconcept|muji|anthropologie|west\s*elm|pottery\s*barn|crate\s*&\s*barrel|but\b)\b/i;

export function isCorporateChain(name = '', website = '') {
  const hay = `${name} ${website}`;
  return CORPORATE_CHAIN_REGEX.test(hay);
}

/**
 * Detects whether an international EU / Morocco phone number is a Mobile (WhatsApp-capable)
 * vs a Landline (Fixe Boutique), mirroring Radar Pulse's phone classification.
 */
export function classifyPhone(phone = '') {
  const raw = String(phone || '').trim();
  if (!raw) return { digits: '', isMobile: false, phoneType: 'NONE', label: '' };
  let digits = raw.replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) digits = digits.slice(1);
  if (digits.startsWith('00')) digits = digits.slice(2);

  // European & Moroccan mobile prefix patterns
  const isMobile =
    /^33[67]\d{8}$/.test(digits) || // France 06/07
    /^447\d{9}$/.test(digits) || // UK 07
    /^491[567]\d{7,9}$/.test(digits) || // Germany 015/016/017
    /^34[67]\d{8}$/.test(digits) || // Spain 6/7
    /^316\d{8}$/.test(digits) || // Netherlands 06
    /^324\d{8}$/.test(digits) || // Belgium 04
    /^393\d{8,9}$/.test(digits) || // Italy 3xx
    /^417[56789]\d{7}$/.test(digits) || // Switzerland 07x
    /^3519\d{8}$/.test(digits) || // Portugal 9xx
    /^467\d{8}$/.test(digits) || // Sweden 07
    /^45[2-9]\d{7}$/.test(digits) || // Denmark mobile
    /^212[67]\d{8}$/.test(digits) || // Morocco 06/07
    /^0[67]\d{8}$/.test(digits);

  return {
    digits,
    isMobile,
    phoneType: isMobile ? 'MOBILE' : 'LANDLINE',
    label: isMobile ? 'WHATSAPP DIRECT' : 'APPEL FIXE (NON WA)',
  };
}

/**
 * Predictive B2B Closing Score (0-100), cloned from Radar Pulse's conversionScorer
 * and tuned for European Moroccan Craft buyers (independent boutiques, email/WA reachability, craft alignment).
 */
export function calculateClosingScore(lead = {}) {
  let score = 48;
  const email = lead.email || lead._email || '';
  const website = lead.website || '';
  const phone = lead.phone || '';
  const ig = lead.instagram || lead._instagram || '';
  const phoneInfo = classifyPhone(phone);
  const rating = Number(lead.rating) || 0;
  const reviews = Number(lead.review_count || lead.reviewCount) || 0;
  const hay = `${lead.name || ''} ${lead.focus_notes || ''} ${lead.primary_type || ''} ${(lead.categories || lead.suggested_categories || []).join(' ')}`.toLowerCase();

  if (email && email.includes('@')) score += 22;
  if (phoneInfo.isMobile) score += 12;
  else if (phone) score += 5;
  if (website) score += 8;
  if (ig) score += 6;
  if (rating >= 4.4) score += 5;
  if (reviews >= 20) score += 4;
  if (/morocc|maroc|berber|boho|artisan|concept|craft|kilim|ceramic|zellige|orient|decor|interior|wholesale|grossiste/.test(hay)) {
    score += 7;
  }
  if (isCorporateChain(lead.name, website)) score -= 45;

  score = Math.max(20, Math.min(99, Math.round(score)));

  if (score >= 85) {
    return {
      score,
      tier: 'ULTRA_HOT',
      label: '🔥 TRÈS CHAUD',
      color: '#34d399',
      badgeBg: 'rgba(16, 185, 129, 0.18)',
      border: 'rgba(16, 185, 129, 0.45)',
    };
  }
  if (score >= 70) {
    return {
      score,
      tier: 'HOT',
      label: '⚡ HAUT POTENTIEL',
      color: '#fbbf24',
      badgeBg: 'rgba(245, 158, 11, 0.18)',
      border: 'rgba(245, 158, 11, 0.45)',
    };
  }
  return {
    score,
    tier: 'WARM',
    label: '🎯 QUALIFIÉ',
    color: '#38bdf8',
    badgeBg: 'rgba(56, 189, 248, 0.16)',
    border: 'rgba(56, 189, 248, 0.4)',
  };
}

export function matchCraftsForLead(categories = [], focusNotes = '', catalogue = []) {
  const wantedCats = new Set((categories || []).map((c) => String(c).toLowerCase()));
  const notesLow = String(focusNotes || '').toLowerCase();

  const scored = catalogue.map((item) => {
    let score = 0;
    const catLow = String(item.category || '').toLowerCase();
    if (wantedCats.has(catLow)) score += 45;
    if (item.min_price_eur != null) score += 25;
    const titleLow = `${item.title_en || ''} ${item.title_fr || ''}`.toLowerCase();
    if (notesLow && /(lamp|light|luminaire|suspens)/.test(notesLow) && catLow.includes('light')) score += 20;
    if (notesLow && /(rug|tapis|kilim|berber)/.test(notesLow) && catLow.includes('rug')) score += 20;
    if (notesLow && /(ceramic|céramique|potter|vaisselle)/.test(notesLow) && catLow.includes('ceramic')) score += 20;
    if (notesLow && /(basket|vanner|panier|straw|cabas)/.test(notesLow) && catLow.includes('basket')) score += 20;
    if (notesLow && /(wood|bois|tray|plateau)/.test(notesLow) && catLow.includes('wood')) score += 20;
    if (notesLow && /(mirror|miroir|wall)/.test(notesLow) && catLow.includes('mirror')) score += 20;
    if (/(zellige|doum|tamegroute|beldi)/.test(titleLow)) score += 8;
    return { item, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const picked = [];
  const used = new Set();
  for (const s of scored) {
    if (picked.length >= 3) break;
    if (!used.has(s.item.id)) {
      used.add(s.item.id);
      picked.push(s.item);
    }
  }
  return picked;
}

export function resolveLeadLanguage(lead = {}) {
  const l = String(lead.language || lead._lang || '').toLowerCase();
  if (['fr', 'de', 'es', 'en'].includes(l)) return l;
  const c = String(lead.country || lead._country || '').toLowerCase();
  if (c.includes('france') || c.includes('belg')) return 'fr';
  if (c.includes('germany') || c.includes('switz') || c.includes('austria')) return 'de';
  if (c.includes('spain')) return 'es';
  return 'en';
}

export function getTrackedCatalogueUrl(boutiqueName = '') {
  const base = 'https://marrakech-collective-catalogue.vercel.app';
  const clean = String(boutiqueName || '').trim();
  return clean ? `${base}/?ref=${encodeURIComponent(clean)}` : base;
}

/**
 * Quality-Gate verified Message #1 generator (Clean signature, NO ICE, NO "150 pieces",
 * short subject line, tracked ?ref= catalogue link, localized EN/FR/DE/ES).
 */
export function buildVerifiedCraftPitch(lead = {}, matchedCards = [], angle = 'no_moq') {
  const lang = resolveLeadLanguage(lead);
  const country = lead.country || lead._country || 'Europe';
  const name = lead.name || 'Boutique';
  const catUrl = getTrackedCatalogueUrl(name);
  const cardLines = (matchedCards || [])
    .slice(0, 3)
    .map((c) => `• ${lang === 'fr' ? c.title_fr || c.title_en : c.title_en}${c.min_price_eur ? ` (${c.price_display})` : ''}`)
    .join('\n');

  const sig =
    'Hassan Tiguidda — The Marrakech Collective (Marrakech, Morocco)\n' +
    'WhatsApp / Tel: +212 632 155 430 | Email: tiguidda76@gmail.com';

  const subject =
    lang === 'fr'
      ? 'Artisan à Marrakech – The Marrakech Collective'
      : 'Direct from Marrakech – The Marrakech Collective';

  if (angle === 'discovery_box') {
    if (lang === 'fr') {
      return {
        lang,
        subject,
        body:
          `Bonjour l'équipe de ${name},\n\n` +
          `Nous apprécions beaucoup votre sélection déco et pensons que ces créations faites main à Marrakech s'intégreraient parfaitement chez vous :\n` +
          `${cardLines ? `${cardLines}\n\n` : ''}` +
          `Pour tester sans risque la qualité de notre atelier, nous proposons un Coffret Découverte Boutique (5 pièces best-sellers) à 240 € tout compris, livraison express DHL/FedEx vers ${country} incluse — et aucun minimum de commande (No MOQ) ensuite.\n\n` +
          `Catalogue : ${catUrl}\n\n` +
          `Bien cordialement,\n${sig}`,
      };
    }
    if (lang === 'de') {
      return {
        lang,
        subject,
        body:
          `Hallo liebes ${name}-Team,\n\n` +
          `Ihre Boutique-Auswahl gefällt uns sehr — diese handgefertigten Stücke aus unserer Werkstatt in Marrakesch passen wunderbar dazu:\n` +
          `${cardLines ? `${cardLines}\n\n` : ''}` +
          `Für einen einfachen Test bieten wir unsere 5-teilige Boutique-Discovery-Box für 240 € komplett inkl. DHL/FedEx-Lieferung nach ${country} an — danach jederzeit ohne Mindestbestellmenge (No MOQ).\n\n` +
          `Katalog: ${catUrl}\n\n` +
          `Herzliche Grüße,\n${sig}`,
      };
    }
    if (lang === 'es') {
      return {
        lang,
        subject,
        body:
          `Hola equipo de ${name},\n\n` +
          `Admiramos vuestra selección y creemos que estas piezas artesanales hechas a mano en Marrakech encajarían genial:\n` +
          `${cardLines ? `${cardLines}\n\n` : ''}` +
          `Para probar nuestra calidad sin riesgo, ofrecemos una Caja Descubrimiento Boutique (5 piezas) por 240 € todo incluido con envío DHL/FedEx a ${country} — y sin pedido mínimo (No MOQ).\n\n` +
          `Catálogo: ${catUrl}\n\n` +
          `Un saludo cordial,\n${sig}`,
      };
    }
    return {
      lang,
      subject,
      body:
        `Hello ${name} Team,\n\n` +
        `We love your curated aesthetic and picked 3 handmade Marrakech pieces that fit your store:\n` +
        `${cardLines ? `${cardLines}\n\n` : ''}` +
        `To make trying our workshop effortless, we offer a Curated 5-Piece Boutique Discovery Box for €240 all-in (DHL/FedEx delivery to ${country} included) — and No Minimum Order Quantity (No MOQ) on all future orders.\n\n` +
        `Catalogue: ${catUrl}\n\n` +
        `Warm regards,\n${sig}`,
    };
  }

  if (angle === 'warm_followup') {
    if (lang === 'fr') {
      return {
        lang,
        subject,
        body:
          `Bonjour l'équipe de ${name},\n\n` +
          `Petit suivi rapide suite à notre message concernant nos créations artisanales faites main à Marrakech.\n\n` +
          `Souhaitez-vous recevoir un devis rapide en EUR (livraison porte-à-porte vers ${country} incluse) ou tester notre Coffret Découverte 5 pièces à 240 € livré ? Aucun minimum de commande.\n\n` +
          `Catalogue : ${catUrl}\n\n` +
          `Bien cordialement,\n${sig}`,
      };
    }
    return {
      lang,
      subject,
      body:
        `Hello ${name} Team,\n\n` +
        `Quick follow-up regarding our handmade Moroccan decor crafted in Marrakech.\n\n` +
        `Would you like a fast EUR quote with door-to-door shipping to ${country}, or our €240 5-Piece Boutique Discovery Box (delivery included)? No minimum order quantity.\n\n` +
        `Catalogue: ${catUrl}\n\n` +
        `Warm regards,\n${sig}`,
    };
  }

  // Default: No-MOQ Direct Marrakech Artisan Pitch
  if (lang === 'fr') {
    return {
      lang,
      subject,
      body:
        `Bonjour l'équipe de ${name},\n\n` +
        `Nous apprécions beaucoup l'univers de votre boutique et avons sélectionné quelques créations de notre atelier à Marrakech qui vous correspondent :\n` +
        `${cardLines ? `${cardLines}\n\n` : ''}` +
        `Nous fabriquons en direct à Marrakech sans aucun minimum de commande (No MOQ), avec tarifs atelier en EUR (-12% dès 10 pcs, -20% dès 25 pcs) et livraison porte-à-porte vers ${country}.\n\n` +
        `Catalogue : ${catUrl}\n\n` +
        `Bien cordialement,\n${sig}`,
    };
  }
  if (lang === 'de') {
    return {
      lang,
      subject,
      body:
        `Hallo liebes ${name}-Team,\n\n` +
        `Ihre kuratierte Auswahl gefällt uns sehr — hier sind 3 handgefertigte Stücke aus unserer Werkstatt in Marrakesch:\n` +
        `${cardLines ? `${cardLines}\n\n` : ''}` +
        `Wir liefern direkt aus Marrakesch ohne Mindestbestellmenge (No MOQ), mit direkten EUR-Werkstattpreisen und Tür-zu-Tür-Versand nach ${country}.\n\n` +
        `Katalog: ${catUrl}\n\n` +
        `Herzliche Grüße,\n${sig}`,
    };
  }
  if (lang === 'es') {
    return {
      lang,
      subject,
      body:
        `Hola equipo de ${name},\n\n` +
        `Nos encanta el estilo de vuestra tienda y hemos seleccionado 3 piezas hechas a mano en Marrakech para vosotros:\n` +
        `${cardLines ? `${cardLines}\n\n` : ''}` +
        `Trabajamos directo desde nuestro taller sin pedido mínimo (No MOQ), con precios en EUR y envío puerta a puerta a ${country}.\n\n` +
        `Catálogo: ${catUrl}\n\n` +
        `Un saludo cordial,\n${sig}`,
    };
  }
  return {
    lang,
    subject,
    body:
      `Hello ${name} Team,\n\n` +
      `We admire your curated collection and selected 3 handmade pieces from our Marrakech workshop that match your store:\n` +
      `${cardLines ? `${cardLines}\n\n` : ''}` +
      `We supply directly from Marrakech with No Minimum Order Quantity (No MOQ), direct EUR workshop pricing (-12% on 10+ pcs, -20% on 25+ pcs), and door-to-door shipping to ${country}.\n\n` +
      `Catalogue: ${catUrl}\n\n` +
      `Warm regards,\n${sig}`,
  };
}
