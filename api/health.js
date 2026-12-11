export default function handler(req, res) {
  const key = (process.env.GOOGLE_MAPS_API_KEY || '').trim();
  res.status(200).json({
    status: 'ok',
    service: 'Atlas Craft Radar Cloud API (Vercel)',
    google_places_configured: Boolean(key),
    google_places_key_preview: key.length > 12 ? `${key.slice(0, 6)}...${key.slice(-4)}` : (key ? 'configured' : ''),
    artisan_profile: {
      brand: 'The Marrakech Collective',
      legal_name: 'AUTO-ENTREPRENEUR : HASSAN TIGUIDDA',
      address: 'Les portes de Marrakech Zone 16 imm 118 app 03, Marrakech',
      city: 'Marrakech, Morocco',
      ice: '1161674000043',
      tax_note: 'Montant en dirhams exonéré de la TVA (Art 91 - II - 1° du Code Général des Impôts)',
      whatsapp: '+212 632 155 430',
      email: 'tiguidda76@gmail.com',
      instagram: '',
      rib: '',
      swift: '',
    },
  });
}
