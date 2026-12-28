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
 * Quality-Gate verified Message #1 generator (Clean signature, NO ICE,
 * short subject line, tracked ?ref= catalogue link, localized EN/FR/DE/ES,
 * honest made-to-order Marrakech sourcing & medium/bulk B2B positioning).
 */
export function buildVerifiedCraftPitch(lead = {}, matchedCards = [], angle = 'sourcing') {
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
      ? `Sourcing & créations artisanales du Maroc pour ${name} · The Marrakech Collective`
      : lang === 'de'
      ? `Marokkanisches Handwerk & Sourcing auf Bestellung für ${name} · The Marrakech Collective`
      : lang === 'es'
      ? `Sourcing y colecciones artesanales de Marruecos para ${name} · The Marrakech Collective`
      : `Moroccan Craft Sourcing & Made-to-Order Collections for ${name} · The Marrakech Collective`;

  if (angle === 'bespoke' || angle === 'discovery_box') {
    if (lang === 'fr') {
      return {
        lang,
        subject,
        body:
          `Bonjour l'équipe de ${name},\n\n` +
          `Nous apprécions beaucoup votre sélection déco et pensons que ces créations artisanales marocaines s'intégreraient parfaitement chez vous :\n` +
          `${cardLines ? `${cardLines}\n\n` : ''}` +
          `Basés à Marrakech, nous accompagnons les boutiques et professionnels dans le sourcing et le développement de collections sur commande auprès de notre réseau de maîtres artisans (sans stock, délai habituel de 2 à 3 semaines selon les pièces, moyennes et grandes quantités, expédition vers ${country} chiffrée sur devis).\n\n` +
          `Catalogue de référence : ${catUrl}\n\n` +
          `Bien cordialement,\n${sig}`,
      };
    }
    if (lang === 'de') {
      return {
        lang,
        subject,
        body:
          `Hallo liebes ${name}-Team,\n\n` +
          `Ihre Boutique-Auswahl gefällt uns sehr — diese handgefertigten Stücke aus Marrakesch passen wunderbar dazu:\n` +
          `${cardLines ? `${cardLines}\n\n` : ''}` +
          `Mit Sitz in Marrakesch unterstützen wir Boutiquen und Großhändler beim Sourcing und der Entwicklung eigener Kollektionen auf Bestellung mit unserem Netzwerk lokaler Meisterhandwerker (kein Lagerbestand, übliche Produktionszeit 2–3+ Wochen, mittlere bis größere B2B-Mengen, Versand nach ${country} auf Anfrage).\n\n` +
          `Referenzkatalog: ${catUrl}\n\n` +
          `Herzliche Grüße,\n${sig}`,
      };
    }
    if (lang === 'es') {
      return {
        lang,
        subject,
        body:
          `Hola equipo de ${name},\n\n` +
          `Admiramos vuestra selección y creemos que estas piezas artesanales de Marruecos encajarían genial:\n` +
          `${cardLines ? `${cardLines}\n\n` : ''}` +
          `Con sede en Marrakech, acompañamos a boutiques y mayoristas en el sourcing y desarrollo de colecciones bajo pedido con nuestra red de maestros artesanos (sin stock, plazo habitual de producción 2–3+ semanas, pedidos medianos y al por mayor, envío a ${country} presupuestado a medida).\n\n` +
          `Catálogo de referencia: ${catUrl}\n\n` +
          `Un saludo cordial,\n${sig}`,
      };
    }
    return {
      lang,
      subject,
      body:
        `Hello ${name} Team,\n\n` +
        `We love your curated aesthetic and picked 3 handmade Moroccan reference pieces that fit your store:\n` +
        `${cardLines ? `${cardLines}\n\n` : ''}` +
        `Based in Marrakech, we partner with European boutiques and wholesalers to source and develop custom collections made to order with our network of local master artisans (no off-the-shelf stock, typical 2–3+ weeks production, medium & bulk B2B orders, export shipping to ${country} quoted per order).\n\n` +
        `Reference Catalogue: ${catUrl}\n\n` +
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
          `Petit suivi rapide suite à notre message concernant notre accompagnement en sourcing et créations artisanales marocaines sur commande depuis Marrakech.\n\n` +
          `Si certaines pièces vous intéressent pour une prochaine commande (moyennes ou grandes quantités, fabrication 2 à 3 semaines hors transport), partagez-moi vos références et quantités pour un devis précis incluant l'expédition vers ${country}.\n\n` +
          `Catalogue de référence : ${catUrl}\n\n` +
          `Bien cordialement,\n${sig}`,
      };
    }
    return {
      lang,
      subject,
      body:
        `Hello ${name} Team,\n\n` +
        `Quick follow-up regarding our made-to-order Moroccan craft sourcing from Marrakech.\n\n` +
        `If any pieces fit an upcoming assortment or project (medium & bulk B2B orders, typical 2–3+ weeks production prior to shipping), share the references and estimated quantities and I'll send a tailored EUR quote including shipping to ${country}.\n\n` +
        `Reference Catalogue: ${catUrl}\n\n` +
        `Warm regards,\n${sig}`,
    };
  }

  // Default: Made-to-Order Marrakech Sourcing Pitch
  if (lang === 'fr') {
    return {
      lang,
      subject,
      body:
        `Bonjour l'équipe de ${name},\n\n` +
        `Nous apprécions beaucoup l'univers de votre boutique et avons repéré quelques modèles artisanaux qui vous correspondent :\n` +
        `${cardLines ? `${cardLines}\n\n` : ''}` +
        `Basés à Marrakech, nous travaillons avec un réseau de maîtres artisans locaux sur commande (sans stock, délai habituel de fabrication de 2 à 3 semaines selon les pièces) principalement pour des commandes de moyennes à grandes quantités, avec tarifs professionnels dégressifs en EUR et expédition organisée vers ${country} sur devis.\n\n` +
        `Catalogue de référence : ${catUrl}\n\n` +
        `Bien cordialement,\n${sig}`,
    };
  }
  if (lang === 'de') {
    return {
      lang,
      subject,
      body:
        `Hallo liebes ${name}-Team,\n\n` +
        `Ihre kuratierte Auswahl gefällt uns sehr — hier sind 3 handgefertigte Referenzmodelle aus Marrakesch:\n` +
        `${cardLines ? `${cardLines}\n\n` : ''}` +
        `Mit Sitz in Marrakesch koordinieren wir Auftragsfertigungen mit unserem Netzwerk lokaler Meisterhandwerker (kein Lagerbestand, übliche Produktionszeit 2–3+ Wochen), vor allem für mittlere bis größere B2B-Mengen, mit EUR-Richtpreisen und individuell kalkuliertem Versand nach ${country}.\n\n` +
        `Referenzkatalog: ${catUrl}\n\n` +
        `Herzliche Grüße,\n${sig}`,
    };
  }
  if (lang === 'es') {
    return {
      lang,
      subject,
      body:
        `Hola equipo de ${name},\n\n` +
        `Nos encanta el estilo de vuestra tienda y hemos seleccionado 3 referencias artesanales de Marruecos para vosotros:\n` +
        `${cardLines ? `${cardLines}\n\n` : ''}` +
        `Desde Marrakech coordinamos producción bajo pedido con nuestra red de maestros artesanos (sin stock, plazo habitual de 2–3+ semanas según piezas), enfocada en pedidos profesionales medianos y al por mayor, con precios orientativos en EUR y envío a ${country} bajo presupuesto.\n\n` +
        `Catálogo de referencia: ${catUrl}\n\n` +
        `Un saludo cordial,\n${sig}`,
    };
  }
  return {
    lang,
    subject,
    body:
      `Hello ${name} Team,\n\n` +
      `We admire your curated collection and selected 3 handmade Moroccan reference pieces that match your store:\n` +
      `${cardLines ? `${cardLines}\n\n` : ''}` +
      `Based in Marrakech, we coordinate made-to-order production with our network of local master artisans (no off-the-shelf stock, typical 2–3+ weeks production depending on pieces), focusing on medium and bulk B2B orders with volume-adjusted EUR pricing and export shipping to ${country} quoted per order.\n\n` +
      `Reference Catalogue: ${catUrl}\n\n` +
      `Warm regards,\n${sig}`,
  };
}
