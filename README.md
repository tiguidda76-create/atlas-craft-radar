# Atlas Craft Radar — The Marrakech Collective

B2B European Moroccan Crafts Discovery Radar + Categorized Digital Catalogue (**151 finished artisanal cards**) built for direct-from-Marrakech artisans with **No Minimum Order Quantity (No MOQ)**.

## Features
- **Radar Overview:** Executive KPIs, Craft Category Supply-vs-Demand Radar Chart, European Country Coverage, Buyer Channel Mix, and B2B Marketplace shortcuts (Faire, Ankorstore, Orderchamp, MyTindy).
- **European Prospects CRM:** Pre-seeded with **58 verified European wholesalers, physical boutiques, concept stores, and online shops** across 11 countries, with Table & Kanban Pipeline views, CSV Import/Export, and automatic matching to your 151 craft cards.
- **Live Places Radar Scanner:** Powered by **Google Places API (New)** (`POST https://places.googleapis.com/v1/places:searchText`) through a server-side FastAPI proxy so you can scan any European city live and save high-fit shops to your CRM.
- **151-Card Categorized Craft Catalogue:** All 151 *The Marrakech Collective* cards organized into 8 clean categories (*Wooden Tableware & Trays*, *Furniture & Tables*, *Lighting & Pendants*, *Baskets & Straw Bags*, *Mirrors & Wall Decor*, *Home Decor & Objects*, *Ceramics & Pottery*, *Rugs & Textiles*) with SKU/price search, inline editing, and a **Custom Printable PDF Client Lookbook Builder**.
- **Multilingual Outreach Studio:** Ready-to-send No-MOQ pitches in English, French, Spanish, German, Italian, and Dutch.

## Run Locally
1. Copy `backend/.env.example` to `backend/.env` and add your `GOOGLE_MAPS_API_KEY` (or paste it inside the dashboard **Settings** modal).
2. Double-click `START.bat` or run:
   ```bash
   # Terminal 1 — FastAPI Backend (port 8095)
   cd backend
   python server.py

   # Terminal 2 — React + Vite Frontend (port 5173)
   npm install
   npm run dev
   ```
3. Open `http://localhost:5173`.

## Google Maps Platform Compliance & Terms
- Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account.
- **APIs Used:** Google Maps Platform Places API (New) — Text Search & Place Details.
- Restrict your production API key (HTTP referrers / server IP and designated APIs) via: https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys
- Use of this application is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentskills_v1).
