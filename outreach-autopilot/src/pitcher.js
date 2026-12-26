import { CONFIG } from './config.js';

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function buildCatalogueLink(prospectName) {
  const ref = encodeURIComponent(String(prospectName || 'Boutique').trim().slice(0, 60));
  return `${CONFIG.catalogueUrl}/?ref=${ref}`;
}

const CAT_LABELS = {
  'Rugs & Textiles': { fr: 'tapis & textiles', es: 'alfombras y textiles', de: 'Teppiche & Textilien', it: 'tappeti e tessili', nl: 'tapijten & textiel' },
  'Ceramics & Pottery': { fr: 'céramique & arts de la table', es: 'cerámica y vajilla', de: 'Keramik & Tischkultur', it: 'ceramiche e tavola', nl: 'keramiek & servies' },
  'Lighting & Pendants': { fr: 'luminaires & suspensions', es: 'iluminación y lámparas', de: 'Lampen & Leuchten', it: 'illuminazione e lampade', nl: 'verlichting & lampen' },
  'Baskets & Straw Bags': { fr: 'vannerie & paniers artisanaux', es: 'cestería y capazos', de: 'Körbe & Naturfaser-Taschen', it: 'cesti e borse in paglia', nl: 'manden & gevlochten tassen' },
  'Wooden Tableware & Trays': { fr: 'plateaux bois & décoration de table', es: 'bandejas de madera y mesa', de: 'Holztabletts & Tischdeko', it: 'vassoi in legno e tavola', nl: 'houten dienbladen & tafeldecoratie' },
  'Furniture & Tables': { fr: 'mobilier & petites tables', es: 'mobiliario y mesas', de: 'Möbel & Beistelltische', it: 'arredi e tavolini', nl: 'meubels & bijzettafels' },
  'Mirrors & Wall Decor': { fr: 'décoration intérieure & miroirs', es: 'decoración mural y espejos', de: 'Wohndeko & Spiegel', it: 'decorazione casa e specchi', nl: 'wanddecoratie & spiegels' },
};

function localizeCategories(categories, lang) {
  const list = (categories || []).slice(0, 3);
  if (!list.length) return lang === 'fr' ? 'décoration artisanale' : 'handcrafted homeware';
  return list.map((c) => CAT_LABELS[c]?.[lang] || c).join(', ');
}

export function buildEmailPitch(prospect) {
  const name = prospect.name || 'Partner';
  const country = prospect.country || 'Europe';
  const lang = (prospect.language || 'en').toLowerCase();
  const cats = localizeCategories(prospect.suggested_categories, lang);
  const link = buildCatalogueLink(name);
  const brand = CONFIG.brandName;

  const sig = `Hassan Tiguidda\n${brand} — Marrakech, Morocco\nOnline Catalogue (165 pieces, direct EUR prices): ${link}\nWhatsApp / Tel: +212 632 155 430`;

  if (lang === 'fr') {
    const subject = pick([
      `Artisanat de Marrakech pour ${name} — Sans minimum de commande`,
      `Atelier direct Marrakech — Sélection pour ${name}`,
      `Collaboration artisanat marocain · ${brand}`,
    ]);
    const opener = pick([
      `Bonjour l'équipe de ${name},`,
      `Bonjour,`,
      `Bonjour à toute l'équipe de ${name},`,
    ]);
    const intro = pick([
      `Nous avons découvert votre boutique ${name} et nous apprécions beaucoup votre univers autour de : ${cats}.`,
      `En parcourant votre sélection chez ${name}, votre esthétique autour de ${cats} nous a immédiatement parlé.`,
      `Nous suivons de près les belles adresses déco en ${country} et votre sélection chez ${name} correspond parfaitement à notre savoir-faire.`,
    ]);
    const cta = pick([
      `Si certaines pièces vous inspirent, vous pouvez les ajouter au panier devis directement sur le site ou simplement me répondre à cet email.`,
      `Seriez-vous intéressé(e) par une petite sélection test ou un devis sur quelques pièces ? Il vous suffit de répondre à ce message.`,
    ]);
    const text =
      `${opener}\n\n` +
      `${intro}\n\n` +
      `Nous sommes un atelier indépendant basé à Marrakech (${brand}), travaillant directement avec des maîtres artisans marocains (luminaires en doum, plateaux bois & zellige, mobilier beldi, miroirs en raphia & laiton, céramique et vannerie).\n\n` +
      `Ce que nous proposons aux boutiques en ${country} :\n` +
      `• Aucun minimum de commande (No MOQ) — dès 1 pièce ou en lot grossiste (-12% à -20%)\n` +
      `• Prix direct atelier en EUR (€) affichés sur nos 165 pièces\n` +
      `• Coffret Découverte Boutique (5 best-sellers à 240 € tout compris, livraison DHL/FedEx incluse)\n` +
      `• Livraison porte-à-porte sécurisée vers ${country} sous 5 à 10 jours ouvrés\n\n` +
      `Notre catalogue en ligne avec tous les prix EUR :\n${link}\n\n` +
      `${cta}\n\n` +
      `Bien cordialement,\n${sig}\n\n` +
      `— Si ce message ne vous concerne pas, répondez simplement "Non merci" et nous ne vous écrirons plus.`;
    return { subject, text, lang };
  }

  if (lang === 'es') {
    const subject = pick([
      `Artesanía directa de Marrakech para ${name} (Sin pedido mínimo)`,
      `Taller artesanal en Marrakech · Catálogo para ${name}`,
    ]);
    const text =
      `Hola equipo de ${name},\n\n` +
      `Hemos descubierto ${name} y nos encanta vuestra curaduría en ${cats}.\n\n` +
      `Somos un taller artesanal directo en Marrakech (${brand}) especializado en lámparas de palma doum, bandejas de madera y zellige, muebles beldi, espejos de rafia y latón, cerámica y cestería.\n\n` +
      `• Sin pedido mínimo (No MOQ) — pequeños lotes de prueba o mayorista (-12% a -20%)\n` +
      `• Precios directos de taller en EUR (€) visibles en nuestras 165 piezas\n` +
      `• Caja Descubrimiento Boutique (5 piezas superventas — 240 € envío DHL/FedEx incluido)\n` +
      `• Envío puerta a puerta a ${country} en 5–10 días laborables\n\n` +
      `Catálogo online con precios en EUR:\n${link}\n\n` +
      `¿Os gustaría recibir una cotización personalizada o probar nuestra caja muestra?\n\n` +
      `Un cordial saludo,\n${sig}\n\n` +
      `— Si no es de vuestro interés, solo respondan "No gracias" y no volveremos a escribir.`;
    return { subject, text, lang };
  }

  if (lang === 'de') {
    const subject = pick([
      `Direkt aus Marrakesch für ${name} — Kunsthandwerk ohne Mindestbestellwert`,
      `Marokkanisches Handwerk direkt aus der Werkstatt · ${brand}`,
    ]);
    const text =
      `Hallo Team von ${name},\n\n` +
      `uns gefällt Ihre kuratierte Auswahl bei ${name} rund um ${cats} sehr gut.\n\n` +
      `Wir sind eine unabhängige Handwerkswerkstatt direkt in Marrakesch (${brand}) für Naturfaser-Lampen, Holz- & Zellige-Tabletts, Beldi-Möbel, Spiegel, Keramik und geflochtene Körbe.\n\n` +
      `• Keine Mindestbestellmenge (No MOQ) — Kleinmengen zum Testen oder Großhandel (-12% bis -20%)\n` +
      `• Direkte EUR-Werkstattpreise für alle 165 handgefertigten Stücke\n` +
      `• 5-teilige Boutique-Musterbox für 240 € inkl. DHL/FedEx-Versand nach ${country}\n` +
      `• Zuverlässiger Tür-zu-Tür-Versand in 5–10 Werktagen\n\n` +
      `Unser Online-Katalog mit allen EUR-Preisen:\n${link}\n\n` +
      `Hätten Sie Interesse an einem unverbindlichen Angebot oder unserer Musterbox?\n\n` +
      `Herzliche Grüße,\n${sig}\n\n` +
      `— Falls kein Interesse besteht, genügt ein kurzes „Nein danke“.`;
    return { subject, text, lang };
  }

  if (lang === 'it') {
    const subject = pick([
      `Artigianato diretto da Marrakech per ${name} (Senza ordine minimo)`,
      `Laboratorio artigianale Marrakech · Catalogo per ${name}`,
    ]);
    const text =
      `Buongiorno team di ${name},\n\n` +
      `abbiamo scoperto ${name} e apprezziamo moltissimo la vostra selezione dedicata a ${cats}.\n\n` +
      `Siamo un laboratorio artigianale diretto a Marrakech (${brand}): lampade in fibra naturale doum, vassoi in legno e zellige, arredi beldi, specchi, ceramiche e cesti intrecciati a mano.\n\n` +
      `• Nessun ordine minimo (No MOQ) — piccoli lotti test o ingrosso (-12% / -20%)\n` +
      `• Prezzi diretti di laboratorio in EUR (€) visibili su tutti i 165 articoli\n` +
      `• Discovery Box Boutique da 5 bestseller a 240 € spedizione DHL/FedEx inclusa\n` +
      `• Spedizione porta a porta in ${country} in 5–10 giorni lavorativi\n\n` +
      `Catalogo online con prezzi EUR:\n${link}\n\n` +
      `Sareste interessati a un preventivo o alla nostra Discovery Box?\n\n` +
      `Cordiali saluti,\n${sig}\n\n` +
      `— Se non interessati, rispondete semplicemente "No grazie".`;
    return { subject, text, lang };
  }

  if (lang === 'nl') {
    const subject = pick([
      `Direct uit Marrakech voor ${name} — Marokkaans handwerk (Geen minimumafname)`,
      `Marrakech ateliercollectie voor ${name} · ${brand}`,
    ]);
    const text =
      `Hallo team van ${name},\n\n` +
      `wat een prachtige collectie bij ${name}, vooral rond ${cats}.\n\n` +
      `Wij zijn een onafhankelijk atelier in Marrakech (${brand}) voor handgemaakte doum-lampen, houten & zellige dienbladen, beldi meubels, spiegels, keramiek en gevlochten manden.\n\n` +
      `• Geen minimale bestelhoeveelheid (No MOQ) — kleine proeforders of groothandel (-12% tot -20%)\n` +
      `• Directe EUR-atelierprijzen op al onze 165 stukken\n` +
      `• 5-delige Boutique Discovery Box voor €240 incl. DHL/FedEx levering in ${country}\n` +
      `• Betrouwbare deur-tot-deur verzending binnen 5–10 werkdagen\n\n` +
      `Bekijk onze online catalogus met directe EUR-prijzen:\n${link}\n\n` +
      `Zullen we een vrijblijvende prijsopgave of proefbox voor jullie klaarmaken?\n\n` +
      `Met vriendelijke groet,\n${sig}\n\n` +
      `— Geen interesse? Antwoord gerust met "Nee bedankt".`;
    return { subject, text, lang };
  }

  // Default English
  const subject = pick([
    `Direct from Marrakech for ${name} — Moroccan Crafts (No MOQ)`,
    `Marrakech Artisan Workshop · Wholesale Catalogue for ${name}`,
    `Handcrafted Moroccan Decor for ${name} (${brand})`,
  ]);
  const opener = pick([
    `Hello ${name} Team,`,
    `Hi ${name} Team,`,
    `Good morning ${name} Team,`,
  ]);
  const text =
    `${opener}\n\n` +
    `We came across ${name} and really admire your curated aesthetic around ${cats}.\n\n` +
    `We are an independent artisan workshop based directly in Marrakech (${brand}), crafting authentic Moroccan homeware — natural doum lighting, carved wood & Zellige trays, Beldi furniture, raffia & brass mirrors, ceramics, and woven baskets.\n\n` +
    `What we offer European boutiques & interior studios:\n` +
    `• No Minimum Order Quantity (No MOQ) — order small trial batches or wholesale bulk (-12% to -20%)\n` +
    `• Transparent direct-from-Marrakech EUR pricing across all 165 pieces\n` +
    `• Curated 5-Piece Boutique Discovery Box (€240 all-in, DHL/FedEx Europe delivery included)\n` +
    `• Reliable door-to-door shipping to ${country} in 5–10 business days\n\n` +
    `Browse our live catalogue with direct EUR prices:\n${link}\n\n` +
    `Would you like a quick quote on any pieces or our €240 Discovery Box? Just reply to this email.\n\n` +
    `Warm regards,\n${sig}\n\n` +
    `— If this isn't relevant for your store, just reply "No thanks" and we won't follow up.`;
  return { subject, text, lang: 'en' };
}

// Short, natural, non-spammy WhatsApp outreach message with subtle variations
export function buildWhatsappPitch(prospect) {
  const name = prospect.name || 'there';
  const country = prospect.country || 'Europe';
  const lang = (prospect.language || 'en').toLowerCase();
  const link = buildCatalogueLink(name);
  const brand = CONFIG.brandName;

  if (lang === 'fr') {
    const greet = pick([`Bonjour l'équipe de ${name} 👋`, `Bonjour ${name} 👋`]);
    return (
      `${greet}\n\n` +
      `Je suis Hassan de *${brand}* (atelier d'artisanat direct à Marrakech). Nous aimons beaucoup votre boutique !\n\n` +
      `Nous fournissons les boutiques en ${country} *sans minimum de commande (No MOQ)* avec prix directs atelier en EUR (luminaires doum, plateaux zellige/bois, mobilier beldi, miroirs, céramique).\n\n` +
      `Voici notre catalogue en ligne (165 pièces avec prix EUR) :\n${link}\n\n` +
      `N'hésitez pas si une pièce ou notre coffret test 5 pièces (240 € livré) vous intéresse.`
    );
  }

  if (lang === 'es') {
    return (
      `¡Hola equipo de ${name}! 👋\n\n` +
      `Soy Hassan de *${brand}* (taller artesanal directo en Marrakech). Nos encanta vuestra tienda.\n\n` +
      `Trabajamos con boutiques en ${country} *sin pedido mínimo (No MOQ)* y precios directos en EUR (lámparas doum, bandejas de madera/zellige, muebles beldi, espejos y cerámica).\n\n` +
      `Nuestro catálogo online (165 piezas con precios EUR):\n${link}\n\n` +
      `Si os interesa alguna pieza o nuestra caja muestra (240 € envío incluido), ¡aquí estoy!`
    );
  }

  if (lang === 'de') {
    return (
      `Hallo Team von ${name} 👋\n\n` +
      `ich bin Hassan von *${brand}* (Handwerkswerkstatt direkt in Marrakesch). Ihre Boutique gefällt uns sehr!\n\n` +
      `Wir liefern an Boutiquen in ${country} *ohne Mindestbestellmenge (No MOQ)* zu direkten EUR-Werkstattpreisen (Doum-Lampen, Zellige-Tabletts, Beldi-Möbel, Spiegel, Keramik).\n\n` +
      `Online-Katalog (165 Stücke mit EUR-Preisen):\n${link}\n\n` +
      `Melden Sie sich gern, falls Stücke oder unsere 240 € Musterbox spannend für Sie sind.`
    );
  }

  if (lang === 'it') {
    return (
      `Buongiorno team di ${name} 👋\n\n` +
      `sono Hassan di *${brand}* (laboratorio artigianale diretto a Marrakech). Apprezziamo molto il vostro negozio!\n\n` +
      `Forniamo boutique in ${country} *senza ordine minimo (No MOQ)* con prezzi diretti in EUR (lampade doum, vassoi legno/zellige, arredi beldi, specchi, ceramiche).\n\n` +
      `Catalogo online (165 pezzi con prezzi EUR):\n${link}\n\n` +
      `Scriveteci pure per qualsiasi informazione o per la nostra Discovery Box da 240 € spedita.`
    );
  }

  if (lang === 'nl') {
    return (
      `Hallo team van ${name} 👋\n\n` +
      `ik ben Hassan van *${brand}* (ambachtelijk atelier direct in Marrakech). Wat een mooie winkel!\n\n` +
      `Wij leveren aan winkels in ${country} *zonder minimumafname (No MOQ)* met directe EUR-prijzen (doum lampen, zellige dienbladen, beldi meubels, spiegels, keramiek).\n\n` +
      `Online catalogus (165 stukken met EUR-prijzen):\n${link}\n\n` +
      `Laat gerust weten als een stuk of onze €240 proefbox interessant is.`
    );
  }

  const greet = pick([`Hello ${name} team 👋`, `Hi ${name} team 👋`]);
  return (
    `${greet}\n\n` +
    `I'm Hassan from *${brand}* (independent artisan workshop in Marrakech). We love your store's style!\n\n` +
    `We supply boutiques in ${country} with *No Minimum Order (No MOQ)* and direct workshop EUR pricing (doum lighting, wood & Zellige trays, Beldi furniture, mirrors, ceramics).\n\n` +
    `Live online catalogue (165 pieces with EUR prices):\n${link}\n\n` +
    `Happy to share a quick quote or details on our €240 5-piece Discovery Box (Europe shipping included).`
  );
}
