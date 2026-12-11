const PLACES_TEXT_SEARCH_URL = 'https://places.googleapis.com/v1/places:searchText';
const PLACES_FIELD_MASK =
  'places.id,places.displayName,places.formattedAddress,places.websiteUri,places.internationalPhoneNumber,places.rating,places.userRatingCount,places.googleMapsUri,places.primaryTypeDisplayName,nextPageToken';

function inferCraftCategories(text) {
  const low = (text || '').toLowerCase();
  const rules = [
    ['Rugs & Textiles', ['rug', 'carpet', 'kilim', 'berber', 'tapis', 'teppich', 'alfombra', 'textile', 'linen']],
    ['Ceramics & Pottery', ['ceramic', 'pottery', 'tamegroute', 'zellige', 'céramique', 'keramik', 'cerámica']],
    ['Lighting & Pendants', ['lamp', 'light', 'lantern', 'luminaire', 'lámpara', 'lampe', 'brass', 'raffia', 'pendant']],
    ['Baskets & Straw Bags', ['basket', 'straw', 'wicker', 'rattan', 'vannerie', 'panier', 'capazo', 'palm', 'doum']],
    ['Wooden Tableware & Trays', ['wood', 'olive', 'tray', 'bowl', 'tableware', 'vaisselle', 'bois']],
    ['Furniture & Tables', ['furniture', 'mobilier', 'möbel', 'muebles', 'table', 'chair', 'bench', 'stool']],
    ['Mirrors & Wall Decor', ['mirror', 'miroir', 'spiegel', 'wall', 'decor', 'concept store', 'homeware', 'interior', 'boutique']],
  ];
  const cats = [];
  for (const [cat, kws] of rules) {
    if (kws.some((kw) => low.includes(kw))) cats.push(cat);
  }
  return cats.length ? cats : ['Home Decor & Objects', 'Ceramics & Pottery', 'Lighting & Pendants'];
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ detail: 'Method not allowed' });
  }

  const apiKey = (process.env.GOOGLE_MAPS_API_KEY || '').trim();
  if (!apiKey) {
    return res.status(400).json({
      detail: {
        code: 'API_KEY_MISSING',
        message: 'GOOGLE_MAPS_API_KEY is not configured in Vercel environment variables.',
      },
    });
  }

  const { query = '', country_code, language_code = 'en', page_size = 12, page_token } = req.body || {};
  if (!String(query).trim()) {
    return res.status(400).json({ detail: 'Search query is required.' });
  }

  const body = {
    textQuery: String(query).trim(),
    pageSize: Math.min(20, Math.max(1, Number(page_size) || 12)),
    languageCode: language_code,
  };
  if (country_code) body.regionCode = String(country_code).toUpperCase();
  if (page_token) body.pageToken = page_token;

  try {
    // Single request — halts cleanly on 400 / 403 / 429 without retrying
    const upstream = await fetch(PLACES_TEXT_SEARCH_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': PLACES_FIELD_MASK,
        'X-Goog-Maps-Solution-ID': 'gmp_git_agentskills_v1',
      },
      body: JSON.stringify(body),
    });

    const data = await upstream.json().catch(() => ({}));
    if (upstream.status === 400 || upstream.status === 403 || upstream.status === 429) {
      return res.status(upstream.status).json({
        detail: {
          code: `PLACES_HTTP_${upstream.status}`,
          message: 'Google Places API (New) returned an error. Halted without retrying — check your API key, enabled APIs, or daily quota.',
          upstream: data,
        },
      });
    }
    if (!upstream.ok) {
      return res.status(upstream.status).json({ detail: data });
    }

    const places = (data.places || []).map((p) => {
      const name = p.displayName?.text || 'Unnamed Shop';
      const primaryType = p.primaryTypeDisplayName?.text || 'Home Goods Store';
      const rating = p.rating ?? null;
      const reviewCount = p.userRatingCount || 0;
      const website = p.websiteUri || '';

      let score = 72;
      if (website) score += 10;
      if (rating && rating >= 4.4) score += 8;
      if (reviewCount >= 25) score += 6;
      if (/(morocc|maroc|berber|boho|orient|concept|artisan|craft|interior|decor|ceramic|rug)/i.test(`${name} ${query}`)) {
        score += 4;
      }

      return {
        place_id: p.id || '',
        name,
        address: p.formattedAddress || '',
        primary_type: primaryType,
        website,
        phone: p.internationalPhoneNumber || '',
        rating,
        user_rating_count: reviewCount,
        google_maps_uri: p.googleMapsUri || '',
        suggested_categories: inferCraftCategories(`${name} ${primaryType} ${query}`),
        fit_score: Math.min(98, score),
      };
    });

    return res.status(200).json({
      query,
      count: places.length,
      next_page_token: data.nextPageToken || null,
      places,
    });
  } catch (err) {
    return res.status(502).json({ detail: `Upstream request failed: ${err.message}` });
  }
}
