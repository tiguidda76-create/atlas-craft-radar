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

  const sigEn = `Hassan Tiguidda\n${brand} — Marrakech, Morocco\nOnline Catalogue (165 reference pieces, indicative EUR prices): ${link}\nWhatsApp / Tel: +212 632 155 430`;
  const sigFr = `Hassan Tiguidda\n${brand} — Marrakech, Maroc\nCatalogue en ligne (165 modèles de référence, tarifs indicatifs EUR) : ${link}\nWhatsApp / Tél : +212 632 155 430`;

  if (lang === 'fr') {
    const subject = pick([
      `Sourcing & créations artisanales du Maroc pour ${name} · ${brand}`,
      `Partenaire sourcing artisanat à Marrakech — Sélection pour ${name}`,
      `Collection artisanale marocaine sur commande · ${name}`,
    ]);
    const opener = pick([
      `Bonjour l'équipe de ${name},`,
      `Bonjour,`,
      `Bonjour à toute l'équipe de ${name},`,
    ]);
    const intro = pick([
      `En parcourant votre sélection chez ${name}, votre univers autour de ${cats} nous a immédiatement parlé.`,
      `Nous avons découvert votre boutique ${name} et nous apprécions beaucoup votre esthétique autour de : ${cats}.`,
      `Nous suivons de près les belles adresses déco en ${country} et votre sélection chez ${name} correspond parfaitement à nos créations.`,
    ]);
    const cta = pick([
      `Si certaines pièces vous intéressent pour une prochaine commande ou un projet, vous pouvez préparer votre sélection sur le site ou simplement répondre à cet email avec les références et quantités souhaitées pour recevoir un devis précis (prix, délai de fabrication et transport).`,
      `Seriez-vous intéressé(e) par un devis personnalisé pour une prochaine collection ou commande professionnelle ? Il vous suffit de répondre à ce message avec les références et quantités envisagées.`,
    ]);
    const text =
      `${opener}\n\n` +
      `${intro}\n\n` +
      `Basés à Marrakech (${brand}), nous accompagnons les boutiques, concept stores, décorateurs et grossistes en ${country} dans le sourcing et la création de collections artisanales marocaines (luminaires en doum, plateaux bois & zellige, mobilier beldi, miroirs en raphia & laiton, céramique et vannerie), en lien direct avec notre réseau de maîtres artisans locaux.\n\n` +
      `Notre fonctionnement :\n` +
      `• Fabrication à la commande (sans stock) : chaque commande est produite sur mesure par nos artisans partenaires, avec un délai habituel de 2 à 3 semaines (variable selon les modèles et les quantités), avant expédition.\n` +
      `• Moyennes et grandes quantités : nous travaillons principalement sur des commandes professionnelles de volume moyen à important (séries boutique, réassorts, projets déco/hôtellerie, grossistes), avec tarifs dégressifs selon les quantités.\n` +
      `• Création & personnalisation : possibilité d'adapter certains modèles ou de développer des collections dédiées avec nos artisans.\n` +
      `• Accompagnement complet : sélection des artisans, suivi de fabrication, contrôle qualité et organisation de l'expédition depuis Marrakech (délai et frais de transport précisés sur devis selon le volume et la destination).\n\n` +
      `Vous pouvez consulter nos 165 modèles de référence avec tarifs indicatifs en EUR ici :\n${link}\n\n` +
      `${cta}\n\n` +
      `Bien cordialement,\n${sigFr}\n\n` +
      `— Si ce message ne correspond pas à vos besoins actuels, répondez simplement « Non merci » et nous ne vous relancerons plus.`;
    return { subject, text, lang };
  }

  if (lang === 'es') {
    const subject = pick([
      `Sourcing y colecciones artesanales de Marruecos para ${name} · ${brand}`,
      `Socio de sourcing artesanal en Marrakech — Selección para ${name}`,
      `Decoración marroquí artesanal bajo pedido · ${name}`,
    ]);
    const text =
      `Hola equipo de ${name},\n\n` +
      `Hemos descubierto ${name} y nos encanta vuestra curaduría en ${cats}.\n\n` +
      `Con sede en Marrakech, en ${brand} colaboramos con boutiques, estudios de interiorismo y mayoristas en ${country} para el sourcing y desarrollo de colecciones artesanales marroquíes (lámparas de palma doum, bandejas de madera y zellige, muebles beldi, espejos de rafia y latón, cerámica y cestería), trabajando directamente con nuestra red local de maestros artesanos.\n\n` +
      `Cómo trabajamos:\n` +
      `• Fabricación bajo pedido (sin stock): cada pedido se produce artesanalmente tras la confirmación con nuestros artesanos asociados. El plazo habitual de producción es de 2 a 3 semanas (o más según las piezas y cantidades), antes del envío.\n` +
      `• Pedidos B2B medianos y al por mayor: nos enfocamos principalmente en pedidos profesionales de volumen medio a grande (reposiciones de tienda, mayoristas, proyectos de interiorismo y hostelería), con precios ajustados por volumen.\n` +
      `• Desarrollo de colecciones y personalización: podemos adaptar modelos existentes o coordinar nuevas colecciones exclusivas con los artesanos.\n` +
      `• Coordinación integral: selección de artesanos, seguimiento de producción, control de calidad y organización del envío internacional desde Marrakech (plazo y coste de transporte presupuestados según volumen y destino).\n\n` +
      `Podéis consultar nuestras 165 referencias con precios orientativos en EUR aquí:\n${link}\n\n` +
      `Si alguna pieza encaja en una próxima colección o proyecto, compartidnos las referencias y cantidades estimadas para preparar un presupuesto detallado con plazos exactos de fabricación y transporte.\n\n` +
      `Un cordial saludo,\n${sigEn}\n\n` +
      `— Si no es de vuestro interés actualmente, solo responded "No gracias" y no volveremos a escribir.`;
    return { subject, text, lang };
  }

  if (lang === 'de') {
    const subject = pick([
      `Marokkanisches Handwerk & Sourcing auf Bestellung für ${name} · ${brand}`,
      `Sourcing-Partner in Marrakesch — Auswahl für ${name}`,
      `Handgefertigte Kollektionen aus Marrakesch · ${name}`,
    ]);
    const text =
      `Hallo Team von ${name},\n\n` +
      `uns gefällt Ihre kuratierte Auswahl bei ${name} rund um ${cats} sehr gut.\n\n` +
      `Mit Sitz in Marrakesch unterstützt ${brand} europäische Boutiquen, Interior-Studios und Großhändler in ${country} beim Sourcing und der Entwicklung handgefertigter marokkanischer Wohnaccessoires (Naturfaser-Lampen aus Doum, Holz- & Zellige-Tabletts, Beldi-Möbel, Spiegel aus Bast & Messing, Keramik und geflochtene Körbe) über unser geprüftes Netzwerk lokaler Meisterhandwerker.\n\n` +
      `Unsere Arbeitsweise:\n` +
      `• Auftragsfertigung (kein Lagerbestand): Jede Bestellung wird nach Bestätigung von unseren Partnerhandwerkern individuell gefertigt. Die übliche Produktionszeit beträgt je nach Modell und Menge 2 bis 3 Wochen (bei größeren oder komplexeren Stücken auch länger), zuzüglich Versand.\n` +
      `• Mittlere und größere B2B-Mengen: Wir konzentrieren uns vor allem auf professionelle Bestellungen in mittleren bis großen Stückzahlen (Sortimente, Großhandel, Hospitality- & Interior-Projekte) mit mengenabhängigen Konditionen.\n` +
      `• Kollektionsentwicklung & Anpassungen: Individuelle Ausführungen, Maße oder eigene Kapselkollektionen setzen wir gemeinsam mit unseren Handwerkern um.\n` +
      `• Komplette Koordination: Auswahl der passenden Handwerker, Produktionsbegleitung, Qualitätskontrolle und Organisation des internationalen Versands ab Marrakesch (Transportkosten und Lieferzeit je nach Volumen und Zielort auf Anfrage).\n\n` +
      `Unsere 165 Referenzmodelle mit unverbindlichen EUR-Richtpreisen finden Sie hier:\n${link}\n\n` +
      `Falls bestimmte Stücke für eine kommende Kollektion oder ein Projekt interessant sind, senden Sie uns gern die Referenzen und geschätzten Mengen für ein individuelles Angebot inklusive Produktions- und Lieferzeit.\n\n` +
      `Herzliche Grüße,\n${sigEn}\n\n` +
      `— Falls aktuell kein Bedarf besteht, genügt ein kurzes „Nein danke“.`;
    return { subject, text, lang };
  }

  if (lang === 'it') {
    const subject = pick([
      `Sourcing e collezioni artigianali dal Marocco per ${name} · ${brand}`,
      `Partner di sourcing artigianale a Marrakech — Selezione per ${name}`,
      `Artigianato marocchino su ordinazione · ${name}`,
    ]);
    const text =
      `Buongiorno team di ${name},\n\n` +
      `abbiamo scoperto ${name} e apprezziamo moltissimo la vostra selezione dedicata a ${cats}.\n\n` +
      `Con sede a Marrakech, ${brand} affianca boutique, interior designer e grossisti in ${country} nel sourcing e nello sviluppo di collezioni artigianali marocchine (lampade in fibra naturale doum, vassoi in legno e zellige, arredi beldi, specchi in rafia e ottone, ceramiche e cesti intrecciati), collaborando direttamente con la nostra rete di maestri artigiani locali.\n\n` +
      `Come lavoriamo:\n` +
      `• Produzione su ordinazione (senza magazzino): ogni ordine viene realizzato a mano su commissione dai nostri artigiani partner, con tempi di produzione abituali di 2–3 settimane (variabili in base ai modelli e ai volumi), prima della spedizione.\n` +
      `• Ordini B2B di medio e grande volume: ci concentriamo principalmente su ordini professionali di medie e grandi quantità (assortimenti boutique, ingrosso, progetti d'interni e ospitalità), con prezzi calibrati sui volumi.\n` +
      `• Creazione e personalizzazione: possibilità di adattare finiture e dimensioni o sviluppare collezioni dedicate con gli artigiani.\n` +
      `• Coordinamento completo: selezione degli artigiani, monitoraggio della produzione, controllo qualità e organizzazione della spedizione internazionale da Marrakech (tempi e costi di trasporto definiti in preventivo in base a volume e destinazione).\n\n` +
      `Potete consultare i nostri 165 modelli di riferimento con prezzi indicativi in EUR qui:\n${link}\n\n` +
      `Se alcune referenze vi interessano per una prossima collezione o un progetto, condividete pure codici e quantità stimate per ricevere un preventivo preciso con tempi di lavorazione e spedizione.\n\n` +
      `Cordiali saluti,\n${sigEn}\n\n` +
      `— Se non è di vostro interesse al momento, rispondete semplicemente "No grazie".`;
    return { subject, text, lang };
  }

  if (lang === 'nl') {
    const subject = pick([
      `Marokkaans handwerk & sourcing op bestelling voor ${name} · ${brand}`,
      `Sourcingpartner in Marrakech — Selectie voor ${name}`,
      `Handgemaakte Marokkaanse collecties op bestelling · ${name}`,
    ]);
    const text =
      `Hallo team van ${name},\n\n` +
      `wat een prachtige collectie bij ${name}, vooral rond ${cats}.\n\n` +
      `Vanuit Marrakech ondersteunt ${brand} Europese boetieks, interieurstudio's en groothandels in ${country} bij het sourcen en ontwikkelen van handgemaakte Marokkaanse wooncollecties (doum-lampen, houten & zellige dienbladen, beldi meubels, spiegels van raffia & messing, keramiek en gevlochten manden) via ons netwerk van lokale meester-ambachtslieden.\n\n` +
      `Hoe wij werken:\n` +
      `• Productie op bestelling (geen voorraad): elke bestelling wordt na bevestiging met de hand vervaardigd door onze aangesloten ambachtslieden. De gebruikelijke productietijd bedraagt 2 tot 3 weken (afhankelijk van de modellen en aantallen), exclusief transport.\n` +
      `• Middelgrote en grote B2B-bestellingen: wij richten ons voornamelijk op professionele bestellingen in middelgrote tot grote aantallen (winkelassortimenten, groothandel, interieur- en horecaprojecten), met volumegerichte tarieven.\n` +
      `• Collectieontwikkeling & maatwerk: aanpassing van afwerkingen of ontwikkeling van eigen collecties in samenwerking met de ambachtslieden.\n` +
      `• Volledige begeleiding: selectie van ambachtslieden, productieopvolging, kwaliteitscontrole en organisatie van internationaal transport vanuit Marrakech (levertijd en verzendkosten op offerte op basis van volume en bestemming).\n\n` +
      `Bekijk onze 165 referentiemodellen met indicatieve EUR-prijzen:\n${link}\n\n` +
      `Interesse voor een aankomende collectie of project? Stuur ons gerust de gewenste referenties en geschatte aantallen voor een offerte op maat met exacte productie- en levertijden.\n\n` +
      `Met vriendelijke groet,\n${sigEn}\n\n` +
      `— Geen interesse op dit moment? Antwoord gerust met "Nee bedankt".`;
    return { subject, text, lang };
  }

  // Default English
  const subject = pick([
    `Moroccan Craft Sourcing & Made-to-Order Collections for ${name} · ${brand}`,
    `Marrakech Craft Sourcing Partner — Curated Selection for ${name}`,
    `Handcrafted Moroccan Homeware Made to Order · ${name}`,
  ]);
  const opener = pick([
    `Hello ${name} Team,`,
    `Hi ${name} Team,`,
    `Good morning ${name} Team,`,
  ]);
  const text =
    `${opener}\n\n` +
    `We came across ${name} and really admire your curated aesthetic around ${cats}.\n\n` +
    `Based in Marrakech, ${brand} partners with European boutiques, wholesalers, and interior studios in ${country} to source and develop handcrafted Moroccan homeware — natural doum lighting, carved wood & Zellige trays, Beldi furniture, raffia & brass mirrors, ceramics, and woven baskets — through our vetted network of local master artisans.\n\n` +
    `How we work:\n` +
    `• Made to order (no off-the-shelf stock): pieces are handcrafted upon order confirmation by our partner artisans. Typical production lead time is 2 to 3+ weeks depending on the designs and quantities, prior to shipping.\n` +
    `• Medium & bulk B2B orders: we focus primarily on medium-to-large professional orders (store assortments, wholesale volumes, hospitality/interior projects) with volume-adjusted pricing.\n` +
    `• Collection development & customization: we can source from our catalogue or coordinate custom finishes and new collections with local artisans.\n` +
    `• End-to-end coordination: artisan matching, production follow-up, quality check, and export shipping arranged from Marrakech (transit time and shipping cost quoted per order based on volume and destination).\n\n` +
    `Explore our 165 reference pieces with indicative EUR pricing:\n${link}\n\n` +
    `If any pieces fit an upcoming collection or project, feel free to share the references and estimated quantities and I'll prepare a tailored quote with exact production and shipping timelines.\n\n` +
    `Warm regards,\n${sigEn}\n\n` +
    `— If this isn't relevant for your store right now, just reply "No thanks" and we won't follow up.`;
  return { subject, text, lang: 'en' };
}

// Short, natural, honest WhatsApp outreach message with subtle variations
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
      `Je suis Hassan de *${brand}*, basé à Marrakech. Nous accompagnons les boutiques et professionnels en ${country} dans le sourcing et la fabrication sur commande de pièces artisanales marocaines auprès de notre réseau de maîtres artisans (luminaires doum, plateaux bois/zellige, mobilier beldi, miroirs, céramique, vannerie).\n\n` +
      `Nous travaillons sur commande (fabrication artisanale, généralement 2 à 3 semaines selon les pièces) principalement pour des commandes de moyennes à grandes quantités, avec suivi complet et expédition organisée sur devis.\n\n` +
      `Voici notre catalogue de référence (165 modèles avec tarifs indicatifs EUR) :\n${link}\n\n` +
      `N'hésitez pas à me répondre si vous souhaitez un devis ou discuter d'une sélection pour votre boutique.`
    );
  }

  if (lang === 'es') {
    return (
      `¡Hola equipo de ${name}! 👋\n\n` +
      `Soy Hassan de *${brand}*, con sede en Marrakech. Colaboramos con boutiques y profesionales en ${country} en el sourcing y desarrollo bajo pedido de decoración artesanal marroquí junto a nuestra red de maestros artesanos (lámparas doum, bandejas de madera/zellige, muebles beldi, espejos, cerámica y cestería).\n\n` +
      `Trabajamos bajo pedido (producción artesanal de 2 a 3+ semanas según piezas), enfocados en pedidos profesionales de volumen medio a grande, con seguimiento completo y envío presupuestado a medida.\n\n` +
      `Catálogo de referencia (165 modelos con precios orientativos en EUR):\n${link}\n\n` +
      `Si os interesa un presupuesto o una selección para vuestra tienda, encantado de comentarlo.`
    );
  }

  if (lang === 'de') {
    return (
      `Hallo Team von ${name} 👋\n\n` +
      `ich bin Hassan von *${brand}* aus Marrakesch. Wir unterstützen Boutiquen und Profis in ${country} beim Sourcing und der Auftragsfertigung marokkanischer Wohnaccessoires mit unserem Netzwerk lokaler Meisterhandwerker (Doum-Lampen, Holz-/Zellige-Tabletts, Beldi-Möbel, Spiegel, Keramik, Körbe).\n\n` +
      `Wir fertigen auf Bestellung (ca. 2–3+ Wochen Produktionszeit je nach Stück) vor allem für mittlere bis größere B2B-Mengen, inklusive Qualitätskontrolle und individuell kalkuliertem Versand.\n\n` +
      `Referenzkatalog (165 Modelle mit EUR-Richtpreisen):\n${link}\n\n` +
      `Melden Sie sich gern für ein individuelles Angebot oder eine Kollektionsauswahl.`
    );
  }

  if (lang === 'it') {
    return (
      `Buongiorno team di ${name} 👋\n\n` +
      `sono Hassan di *${brand}*, con sede a Marrakech. Affianchiamo boutique e professionisti in ${country} nel sourcing e nella produzione su ordinazione di artigianato marocchino con la nostra rete di maestri artigiani (lampade doum, vassoi legno/zellige, arredi beldi, specchi, ceramiche, cesti).\n\n` +
      `Lavoriamo su ordinazione (produzione artigianale di 2–3+ settimane in base ai modelli) principalmente per ordini professionali di medie e grandi quantità, con controllo qualità e spedizione su preventivo.\n\n` +
      `Catalogo di riferimento (165 modelli con prezzi indicativi EUR):\n${link}\n\n` +
      `Scrivetemi pure se desiderate un preventivo o valutare una selezione per il vostro negozio.`
    );
  }

  if (lang === 'nl') {
    return (
      `Hallo team van ${name} 👋\n\n` +
      `ik ben Hassan van *${brand}* in Marrakech. Wij helpen winkels en interieurprofessionals in ${country} met sourcing en productie op bestelling van Marokkaans handwerk via ons netwerk van lokale meester-ambachtslieden (doum-lampen, houten/zellige dienbladen, beldi meubels, spiegels, keramiek, manden).\n\n` +
      `Wij werken op bestelling (productietijd doorgaans 2–3+ weken afhankelijk van de stukken) voornamelijk voor middelgrote tot grote B2B-bestellingen, inclusief kwaliteitscontrole en transport op offerte.\n\n` +
      `Referentiecatalogus (165 modellen met indicatieve EUR-prijzen):\n${link}\n\n` +
      `Laat gerust weten als u een offerte op maat of collectievoorstel wilt bespreken.`
    );
  }

  const greet = pick([`Hello ${name} team 👋`, `Hi ${name} team 👋`]);
  return (
    `${greet}\n\n` +
    `I'm Hassan from *${brand}*, based in Marrakech. We partner with boutiques and interior buyers in ${country} to source and develop handcrafted Moroccan homeware through our network of local master artisans (doum lighting, wood & Zellige trays, Beldi furniture, mirrors, ceramics, baskets).\n\n` +
    `We work made-to-order (typically 2–3+ weeks production depending on the pieces) focusing mainly on medium and bulk B2B orders, with full production follow-up and shipping quoted per order.\n\n` +
    `Reference catalogue (165 pieces with indicative EUR prices):\n${link}\n\n` +
    `Happy to share a tailored quote or discuss a selection for your store.`
  );
}
