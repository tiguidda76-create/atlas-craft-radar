export default function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ detail: 'Method not allowed' });
  const { prospect_name = 'Partner', country = 'Europe', language = 'en', categories = [], selected_skus = [], custom_focus = '' } = req.body || {};
  const brand = 'The Marrakech Collective';
  const sig = `Hassan Tiguidda — ${brand} (Marrakech, Morocco)\nWhatsApp / Tel: +212 632 155 430 | Email: tiguidda76@gmail.com`;
  const cats = categories.slice(0, 3).join(', ') || 'Moroccan handmade crafts';
  const focus = custom_focus || cats;
  const skusLine = selected_skus.length ? `\nHighlighted Catalogue Refs: ${selected_skus.slice(0, 6).join(', ')}` : '';
  const lang = String(language || 'en').toLowerCase();

  let subject = `Moroccan Craft Sourcing & Made-to-Order Collections · ${brand}`;
  let body =
    `Hello ${prospect_name} Team,\n\n` +
    `We admire the curated collection at ${prospect_name}, especially your focus on ${focus}.\n\n` +
    `Based in Marrakech, ${brand} partners with European boutiques, wholesalers, and interior studios to source and develop handcrafted Moroccan homeware through our vetted network of local master artisans.\n\n` +
    `• Made to order (no stock): handcrafted upon order confirmation (typically 2 to 3+ weeks production prior to shipping)\n` +
    `• Focused on medium & bulk B2B orders with volume-adjusted indicative EUR pricing\n` +
    `• End-to-end coordination & organized export shipping to ${country} quoted per order${skusLine}\n\n` +
    `Would you like us to share our categorized reference lookbook (${cats}) or prepare a tailored quote based on your estimated quantities?\n\n` +
    `Warm regards,\n${sig}`;

  if (lang === 'fr') {
    subject = `Sourcing & créations artisanales du Maroc · ${brand}`;
    body =
      `Bonjour l'équipe de ${prospect_name},\n\n` +
      `Nous apprécions beaucoup la sélection de ${prospect_name}, notamment autour de : ${focus}.\n\n` +
      `Basés à Marrakech (${brand}), nous accompagnons les boutiques, décorateurs et grossistes dans le sourcing et la fabrication sur commande d'artisanat marocain auprès de notre réseau de maîtres artisans locaux.\n\n` +
      `• Fabrication à la commande (sans stock) : délai habituel de 2 à 3 semaines selon les pièces et volumes, hors transport\n` +
      `• Commandes de moyennes à grandes quantités avec tarifs professionnels dégressifs en EUR (€)\n` +
      `• Suivi qualité & expédition organisée vers ${country} sur devis${skusLine}\n\n` +
      `Souhaitez-vous consulter notre catalogue de référence (${cats}) ou recevoir un devis personnalisé selon vos quantités ?\n\n` +
      `Bien cordialement,\n${sig}`;
  } else if (lang === 'es') {
    subject = `Sourcing y colecciones artesanales de Marruecos · ${brand}`;
    body =
      `Hola equipo de ${prospect_name},\n\n` +
      `Nos encanta vuestra selección en ${focus}. Con sede en Marrakech, en ${brand} colaboramos con nuestra red de maestros artesanos para producir decoración marroquí bajo pedido (sin stock, producción habitual de 2 a 3+ semanas), enfocada en pedidos B2B medianos y al por mayor, con precios orientativos en EUR y envío a ${country} presupuestado a medida.${skusLine}\n\n` +
      `¿Os gustaría recibir nuestro catálogo de referencia y un presupuesto según cantidades?\n\n` +
      `Un cordial saludo,\n${sig}`;
  } else if (lang === 'de') {
    subject = `Marokkanisches Handwerk & Sourcing auf Bestellung · ${brand}`;
    body =
      `Hallo Team von ${prospect_name},\n\n` +
      `uns gefällt Ihre Auswahl rund um ${focus}. Mit Sitz in Marrakesch unterstützt ${brand} Boutiquen und Großhändler beim Sourcing und der Auftragsfertigung marokkanischer Wohnaccessoires mit lokalen Meisterhandwerkern (kein Lagerbestand, übliche Produktionszeit 2–3+ Wochen), mit Fokus auf mittlere und größere B2B-Mengen sowie individuell kalkuliertem Versand nach ${country}.${skusLine}\n\n` +
      `Dürfen wir Ihnen unseren Referenzkatalog zusenden?\n\n` +
      `Herzliche Grüße,\n${sig}`;
  } else if (lang === 'it') {
    subject = `Sourcing e collezioni artigianali dal Marocco · ${brand}`;
    body =
      `Buongiorno team di ${prospect_name},\n\n` +
      `apprezziamo molto la vostra selezione per ${focus}. Con sede a Marrakech, ${brand} collabora con una rete di maestri artigiani locali per la produzione su ordinazione di artigianato marocchino (senza magazzino, tempi abituali di 2–3+ settimane), dedicata a ordini B2B di medio e grande volume con prezzi indicativi in EUR e spedizione in ${country} su preventivo.${skusLine}\n\n` +
      `Possiamo inviarvi il nostro catalogo di riferimento?\n\n` +
      `Cordiali saluti,\n${sig}`;
  } else if (lang === 'nl') {
    subject = `Marokkaans handwerk & sourcing op bestelling · ${brand}`;
    body =
      `Hallo team van ${prospect_name},\n\n` +
      `wat een mooie collectie rond ${focus}. Vanuit Marrakech ondersteunt ${brand} boetieks en groothandels bij sourcing en productie op bestelling van Marokkaans handwerk met lokale meester-ambachtslieden (geen voorraad, productietijd doorgaans 2–3+ weken), gericht op middelgrote en grote B2B-bestellingen met verzending naar ${country} op offerte.${skusLine}\n\n` +
      `Mogen wij onze referentiecatalogus toesturen?\n\n` +
      `Met vriendelijke groet,\n${sig}`;
  }

  return res.status(200).json({ subject, body, language: lang });
}
