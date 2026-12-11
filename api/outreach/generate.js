export default function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ detail: 'Method not allowed' });
  const { prospect_name = 'Partner', country = 'Europe', language = 'en', categories = [], selected_skus = [], custom_focus = '' } = req.body || {};
  const brand = 'The Marrakech Collective';
  const sig = `Hassan Tiguidda — ${brand} (Marrakech, Morocco)\nOnline Catalogue (151 pieces): https://marrakech-collective-catalogue.vercel.app\nAUTO-ENTREPRENEUR : HASSAN TIGUIDDA | ICE: 1161674000043\nWhatsApp / Tel: +212 632 155 430 | Email: tiguidda76@gmail.com`;
  const cats = categories.slice(0, 3).join(', ') || 'Moroccan handmade crafts';
  const focus = custom_focus || cats;
  const skusLine = selected_skus.length ? `\nHighlighted Catalogue Refs: ${selected_skus.slice(0, 6).join(', ')}` : '';
  const lang = String(language || 'en').toLowerCase();

  let subject = `Direct from Marrakech – ${brand}`;
  let body =
    `Hello ${prospect_name} Team,\n\n` +
    `We admire the curated collection at ${prospect_name}, especially your focus on ${focus}.\n\n` +
    `We are independent artisans based directly in Marrakech (${brand}), crafting authentic Moroccan homeware and decor.\n\n` +
    `• No Minimum Order Quantity (No MOQ) — order small trial batches, custom pieces, or full wholesale bulk\n` +
    `• Direct Marrakech workshop pricing in EUR (€)\n` +
    `• Reliable door-to-door shipping to ${country}${skusLine}\n\n` +
    `Would you like us to send our categorized PDF lookbook (${cats}) and wholesale sheet?\n\n` +
    `Warm regards,\n${sig}`;

  if (lang === 'fr') {
    subject = `Artisan à Marrakech – ${brand}`;
    body =
      `Bonjour l'équipe de ${prospect_name},\n\n` +
      `Nous apprécions beaucoup la sélection de ${prospect_name}, notamment autour de : ${focus}.\n\n` +
      `Basés à Marrakech (${brand}), nous fabriquons et fournissons directement de l'artisanat marocain authentique fait main.\n\n` +
      `• Aucun minimum de commande (No MOQ) : petites quantités test ou volumes grossistes\n` +
      `• Prix direct atelier en EUR (€) et tarifs dégressifs sur volumes\n` +
      `• Expédition porte-à-porte vers ${country}${skusLine}\n\n` +
      `Souhaitez-vous recevoir notre catalogue PDF organisé par catégorie (${cats}) ?\n\n` +
      `Bien cordialement,\n${sig}`;
  } else if (lang === 'es') {
    subject = `Artesano en Marrakech – ${brand}`;
    body = `Hola equipo de ${prospect_name},\n\nNos encanta vuestra selección en ${focus}. Somos un taller en Marrakech (${brand}) sin pedido mínimo (No MOQ) con precios directos en EUR y envío a ${country}.${skusLine}\n\n¿Podemos enviaros nuestro catálogo PDF?\n\nUn cordial saludo,\n${sig}`;
  } else if (lang === 'de') {
    subject = `Direkt aus Marrakesch – ${brand}`;
    body = `Hallo Team von ${prospect_name},\n\nuns gefällt Ihre Auswahl rund um ${focus}. Wir fertigen direkt in Marrakesch (${brand}) ohne Mindestbestellmenge (No MOQ) mit EUR-Werkstattpreisen und Versand nach ${country}.${skusLine}\n\nDürfen wir Ihnen unseren PDF-Katalog zusenden?\n\nHerzliche Grüße,\n${sig}`;
  } else if (lang === 'it') {
    subject = `Artigiano da Marrakech – ${brand}`;
    body = `Buongiorno team di ${prospect_name},\n\napprezziamo molto la vostra selezione per ${focus}. Siamo un laboratorio a Marrakech (${brand}) senza ordine minimo (No MOQ) con prezzi diretti in EUR e spedizione in ${country}.${skusLine}\n\nPossiamo inviarvi il nostro catalogo PDF?\n\nCordiali saluti,\n${sig}`;
  } else if (lang === 'nl') {
    subject = `Direct uit Marrakech – ${brand}`;
    body = `Hallo team van ${prospect_name},\n\nwat een mooie collectie rond ${focus}. Wij werken direct vanuit Marrakech (${brand}) zonder minimale afname (No MOQ) met EUR-atelierprijzen en verzending naar ${country}.${skusLine}\n\nMogen wij onze PDF-catalogus toesturen?\n\nMet vriendelijke groet,\n${sig}`;
  }

  return res.status(200).json({ subject, body, language: lang });
}
