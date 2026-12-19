// Atlas Craft Radar Cloud API — Reads persistent visitor telemetry from Vercel Blob (no external deps)

const BLOB_API = 'https://blob.vercel-storage.com';
const BLOB_PATH = 'visitors.json';

async function fetchBlobEvents(token) {
  const listResp = await fetch(`${BLOB_API}?prefix=${encodeURIComponent(BLOB_PATH)}&limit=5`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'x-api-version': '7',
    },
  });
  if (!listResp.ok) return [];
  const listData = await listResp.json();
  const blobs = listData.blobs || [];
  const match = blobs.find((b) => b.pathname === BLOB_PATH) || blobs[0];
  if (!match?.url) return [];

  const dataResp = await fetch(match.url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!dataResp.ok) return [];
  const parsed = await dataResp.json();
  return Array.isArray(parsed) ? parsed : [];
}

function summarizeEvents(events) {
  const uniqueIds = new Set();
  const byCountry = {};
  const namedMap = {};
  let hotIntentCount = 0;

  for (const ev of events) {
    const uid = ev.visitor_id || ev.visitor_ref || `${ev.city}-${ev.country}-${ev.device}`;
    uniqueIds.add(uid);
    const ctry = ev.country || 'Unknown';
    byCountry[ctry] = (byCountry[ctry] || 0) + 1;

    if (['add_to_quote', 'whatsapp_click', 'email_click'].includes(ev.event)) {
      hotIntentCount++;
    }

    const label = ev.visitor_ref || (ev.city ? `Guest (${ev.city}, ${ev.country})` : `Guest (${ctry})`);
    if (!namedMap[label]) {
      namedMap[label] = {
        name: label,
        is_named_boutique: Boolean(ev.visitor_ref),
        city: ev.city || '',
        country: ev.country || '',
        device: ev.device || '',
        visits: 0,
        hot_actions: 0,
        last_seen: ev.timestamp,
        items_viewed: [],
      };
    }
    namedMap[label].visits += 1;
    if (['add_to_quote', 'whatsapp_click', 'email_click'].includes(ev.event)) {
      namedMap[label].hot_actions += 1;
    }
    if (ev.detail && !namedMap[label].items_viewed.includes(ev.detail) && namedMap[label].items_viewed.length < 5) {
      namedMap[label].items_viewed.push(ev.detail);
    }
  }

  const hotLeads = Object.values(namedMap)
    .sort((a, b) => (b.hot_actions * 5 + b.visits) - (a.hot_actions * 5 + a.visits))
    .slice(0, 15);

  const quoteRequests = events
    .filter(
      (ev) =>
        ['quote_submit', 'whatsapp_click', 'email_click'].includes(ev.event) &&
        Array.isArray(ev.items) &&
        ev.items.length > 0
    )
    .slice(0, 30);

  return {
    total_events: events.length,
    unique_visitors: uniqueIds.size,
    named_boutiques: Object.values(namedMap).filter((x) => x.is_named_boutique).length,
    hot_intent_clicks: hotIntentCount,
    quote_requests_count: quoteRequests.length,
    by_country: Object.entries(byCountry)
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => ({ name, count })),
    hot_leads: hotLeads,
    quote_requests: quoteRequests,
  };
}

export default async function handler(req, res) {
  const token = (process.env.BLOB_READ_WRITE_TOKEN || '').trim();
  if (!token) {
    return res.status(200).json({
      configured: false,
      summary: { total_events: 0, unique_visitors: 0, named_boutiques: 0, hot_intent_clicks: 0, quote_requests_count: 0, by_country: [], hot_leads: [] },
      quote_requests: [],
      events: [],
    });
  }

  try {
    const events = await fetchBlobEvents(token);
    const summary = summarizeEvents(events);
    return res.status(200).json({
      configured: true,
      summary,
      quote_requests: summary.quote_requests || [],
      events,
    });
  } catch (err) {
    return res.status(500).json({ detail: `Failed to load visitors: ${err.message}` });
  }
}
