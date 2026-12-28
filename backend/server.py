"""
Atlas Craft Radar — Backend API Server
Powered by FastAPI + SQLite + Google Places API (New) Live Proxy
Designed for The Marrakech Collective (Marrakech Made-to-Order Craft Sourcing & B2B Collections)
"""

from __future__ import annotations

import base64
import csv
import io
import json
import os
import re
import sqlite3
import subprocess
import uuid
from urllib.parse import urljoin, urlparse
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

import httpx
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

BASE_DIR = Path(__file__).parent
DATA_DIR = BASE_DIR / "data"
DB_PATH = DATA_DIR / "atlas_craft_radar.db"
ENV_PATH = BASE_DIR / ".env"
SEED_PROSPECTS_PATH = DATA_DIR / "seed_prospects.json"
CATALOGUE_PATH = DATA_DIR / "catalogue.json"

DATA_DIR.mkdir(parents=True, exist_ok=True)


def load_env_file() -> Dict[str, str]:
    env_map: Dict[str, str] = {}
    if ENV_PATH.exists():
        for raw in ENV_PATH.read_text(encoding="utf-8").splitlines():
            line = raw.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            env_map[k.strip()] = v.strip().strip('"').strip("'")
    for key in [
        "GOOGLE_MAPS_API_KEY",
        "ALLOWED_ORIGINS",
        "ARTISAN_BRAND_NAME",
        "ARTISAN_LEGAL_NAME",
        "ARTISAN_ADDRESS",
        "ARTISAN_CITY",
        "ARTISAN_ICE",
        "ARTISAN_TAX_NOTE",
        "ARTISAN_WHATSAPP",
        "ARTISAN_EMAIL",
        "ARTISAN_INSTAGRAM",
        "ARTISAN_RIB",
        "ARTISAN_SWIFT",
        "BLOB_READ_WRITE_TOKEN",
    ]:
        if os.environ.get(key):
            env_map[key] = os.environ[key]
    return env_map


def get_google_maps_api_key() -> str:
    return load_env_file().get("GOOGLE_MAPS_API_KEY", "").strip()


def get_allowed_origins() -> List[str]:
    raw = load_env_file().get(
        "ALLOWED_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173",
    )
    return [o.strip() for o in raw.split(",") if o.strip()]


app = FastAPI(
    title="Atlas Craft Radar API",
    description="B2B European Moroccan Crafts Discovery Radar + Categorized Digital Catalogue for The Marrakech Collective",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_allowed_origins() + ["*"],
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# SQLite Database Layer (Prospects CRM + Activity Logs)
# ---------------------------------------------------------------------------

def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    conn = get_conn()
    cur = conn.cursor()
    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS prospects (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            country TEXT NOT NULL,
            city TEXT DEFAULT '',
            client_type TEXT DEFAULT 'Physical Boutique',
            website TEXT DEFAULT '',
            email TEXT DEFAULT '',
            phone TEXT DEFAULT '',
            instagram TEXT DEFAULT '',
            place_id TEXT DEFAULT '',
            google_maps_uri TEXT DEFAULT '',
            categories_json TEXT DEFAULT '[]',
            focus_notes TEXT DEFAULT '',
            fit_score INTEGER DEFAULT 80,
            language TEXT DEFAULT 'en',
            stage TEXT DEFAULT 'New',
            source TEXT DEFAULT 'Manual',
            notes TEXT DEFAULT '',
            last_contacted_at TEXT DEFAULT '',
            created_at TEXT NOT NULL
        )
        """
    )
    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS invoices (
            id TEXT PRIMARY KEY,
            invoice_number TEXT NOT NULL,
            doc_type TEXT DEFAULT 'Facture Proforma',
            client_name TEXT NOT NULL,
            client_country TEXT DEFAULT 'France',
            client_address TEXT DEFAULT '',
            client_email TEXT DEFAULT '',
            currency TEXT DEFAULT 'EUR',
            items_json TEXT DEFAULT '[]',
            shipping_cost REAL DEFAULT 0,
            discount REAL DEFAULT 0,
            total_amount REAL DEFAULT 0,
            status TEXT DEFAULT 'Draft',
            issue_date TEXT NOT NULL,
            due_date TEXT DEFAULT '',
            include_bank INTEGER DEFAULT 1,
            notes TEXT DEFAULT '',
            created_at TEXT NOT NULL
        )
        """
    )
    conn.commit()
    # Seed verified European prospects if table is empty
    cur.execute("SELECT COUNT(*) FROM prospects")
    count = cur.fetchone()[0]
    if count == 0 and SEED_PROSPECTS_PATH.exists():
        seeds = json.loads(SEED_PROSPECTS_PATH.read_text(encoding="utf-8-sig"))
        now = datetime.now(timezone.utc).isoformat()
        for s in seeds:
            cur.execute(
                """
                INSERT OR IGNORE INTO prospects (
                    id, name, country, city, client_type, website, email, phone,
                    instagram, place_id, google_maps_uri, categories_json,
                    focus_notes, fit_score, language, stage, source, notes, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    s.get("id") or f"lead-{uuid.uuid4().hex[:8]}",
                    s["name"],
                    s.get("country", "Europe"),
                    s.get("city", ""),
                    s.get("client_type", "Physical Boutique"),
                    s.get("website", ""),
                    s.get("email", ""),
                    s.get("phone", ""),
                    s.get("instagram", ""),
                    s.get("place_id", ""),
                    s.get("google_maps_uri", ""),
                    json.dumps(s.get("categories", []), ensure_ascii=False),
                    s.get("focus_notes", ""),
                    int(s.get("fit_score", 85)),
                    s.get("language", "en"),
                    s.get("stage", "New"),
                    s.get("source", "Verified EU Directory"),
                    s.get("notes", ""),
                    now,
                ),
            )
        conn.commit()
    conn.close()


def row_to_prospect(row: sqlite3.Row) -> Dict[str, Any]:
    d = dict(row)
    try:
        d["categories"] = json.loads(d.pop("categories_json", "[]") or "[]")
    except Exception:
        d["categories"] = []
    return d


init_db()


# ---------------------------------------------------------------------------
# Pydantic Schemas
# ---------------------------------------------------------------------------

class ProspectCreate(BaseModel):
    name: str
    country: str = "France"
    city: str = ""
    client_type: str = "Physical Boutique"
    website: str = ""
    email: str = ""
    phone: str = ""
    instagram: str = ""
    place_id: str = ""
    google_maps_uri: str = ""
    categories: List[str] = Field(default_factory=list)
    focus_notes: str = ""
    fit_score: int = 85
    language: str = "en"
    stage: str = "New"
    source: str = "Manual"
    notes: str = ""


class ProspectUpdate(BaseModel):
    name: Optional[str] = None
    country: Optional[str] = None
    city: Optional[str] = None
    client_type: Optional[str] = None
    website: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    instagram: Optional[str] = None
    categories: Optional[List[str]] = None
    focus_notes: Optional[str] = None
    fit_score: Optional[int] = None
    language: Optional[str] = None
    stage: Optional[str] = None
    notes: Optional[str] = None
    last_contacted_at: Optional[str] = None


class CatalogueCreate(BaseModel):
    title_en: str
    title_fr: str = ""
    category: str = "Home Decor & Objects"
    card_number: str = ""
    min_price_eur: Optional[float] = None
    max_price_eur: Optional[float] = None
    skus: List[str] = Field(default_factory=list)
    description: str = ""
    image_data_url: Optional[str] = None
    web_image: Optional[str] = None


class CatalogueUpdate(BaseModel):
    title_fr: Optional[str] = None
    title_en: Optional[str] = None
    category: Optional[str] = None
    card_number: Optional[str] = None
    min_price_eur: Optional[float] = None
    max_price_eur: Optional[float] = None
    skus: Optional[List[str]] = None
    description: Optional[str] = None
    image_data_url: Optional[str] = None
    web_image: Optional[str] = None


class PlacesSearchRequest(BaseModel):
    query: str
    country_code: Optional[str] = None
    language_code: str = "en"
    page_size: int = Field(default=12, ge=1, le=20)
    page_token: Optional[str] = None


class ApiKeyConfigRequest(BaseModel):
    google_maps_api_key: Optional[str] = None
    artisan_whatsapp: Optional[str] = None
    artisan_email: Optional[str] = None
    artisan_instagram: Optional[str] = None
    artisan_legal_name: Optional[str] = None
    artisan_address: Optional[str] = None
    artisan_ice: Optional[str] = None
    artisan_rib: Optional[str] = None
    artisan_swift: Optional[str] = None


class OutreachGenerateRequest(BaseModel):
    prospect_name: str
    country: str
    language: str = "en"
    categories: List[str] = Field(default_factory=list)
    selected_skus: List[str] = Field(default_factory=list)
    custom_focus: str = ""


class InvoiceLineItem(BaseModel):
    ref: str = ""
    description: str
    qty: int = 1
    unit_price: float = 0.0


class InvoiceCreate(BaseModel):
    invoice_number: Optional[str] = None
    doc_type: str = "Facture Proforma"
    client_name: str
    client_country: str = "France"
    client_address: str = ""
    client_email: str = ""
    currency: str = "EUR"
    items: List[InvoiceLineItem] = Field(default_factory=list)
    shipping_cost: float = 0.0
    discount: float = 0.0
    status: str = "Draft"
    issue_date: Optional[str] = None
    due_date: str = ""
    include_bank: bool = True
    notes: str = ""


class InvoiceStatusUpdate(BaseModel):
    status: str


class AiTeamRequest(BaseModel):
    agent: str = "hermes"  # scout | hermes | curator | logistics
    prompt: str
    language: str = "fr"
    prospect_name: str = ""
    country: str = "France"
    budget_eur: Optional[float] = None


class WebsiteEnrichRequest(BaseModel):
    website: str


class CopilotChatRequest(BaseModel):
    message: str
    context: Dict[str, Any] = Field(default_factory=dict)


# ---------------------------------------------------------------------------
# Health & Configuration Endpoints
# ---------------------------------------------------------------------------

@app.get("/api/health")
def health():
    env = load_env_file()
    key = env.get("GOOGLE_MAPS_API_KEY", "").strip()
    return {
        "status": "ok",
        "service": "Atlas Craft Radar API",
        "google_places_configured": bool(key),
        "google_places_key_preview": f"{key[:6]}...{key[-4:]}" if len(key) > 12 else ("configured" if key else ""),
        "artisan_profile": {
            "brand": env.get("ARTISAN_BRAND_NAME", "The Marrakech Collective"),
            "legal_name": env.get("ARTISAN_LEGAL_NAME", "AUTO-ENTREPRENEUR : HASSAN TIGUIDDA"),
            "address": env.get("ARTISAN_ADDRESS", "Les portes de Marrakech Zone 16 imm 118 app 03, Marrakech"),
            "city": env.get("ARTISAN_CITY", "Marrakech, Morocco"),
            "ice": env.get("ARTISAN_ICE", "1161674000043"),
            "tax_note": env.get("ARTISAN_TAX_NOTE", "Montant en dirhams exonéré de la TVA (Art 91 - II - 1° du Code Général des Impôts)"),
            "whatsapp": env.get("ARTISAN_WHATSAPP", "+212 632 155 430"),
            "email": env.get("ARTISAN_EMAIL", "tiguidda76@gmail.com"),
            "instagram": env.get("ARTISAN_INSTAGRAM", ""),
            "rib": env.get("ARTISAN_RIB", ""),
            "swift": env.get("ARTISAN_SWIFT", ""),
        },
    }


@app.post("/api/config/api-key")
def save_api_key(payload: ApiKeyConfigRequest):
    """Save Google Maps Platform API key & artisan contact info to local backend/.env."""
    env = load_env_file()
    if payload.google_maps_api_key is not None and payload.google_maps_api_key.strip():
        env["GOOGLE_MAPS_API_KEY"] = payload.google_maps_api_key.strip()
    if payload.artisan_whatsapp is not None:
        env["ARTISAN_WHATSAPP"] = payload.artisan_whatsapp.strip()
    if payload.artisan_email is not None:
        env["ARTISAN_EMAIL"] = payload.artisan_email.strip()
    if payload.artisan_instagram is not None:
        env["ARTISAN_INSTAGRAM"] = payload.artisan_instagram.strip()
    if payload.artisan_legal_name is not None:
        env["ARTISAN_LEGAL_NAME"] = payload.artisan_legal_name.strip()
    if payload.artisan_address is not None:
        env["ARTISAN_ADDRESS"] = payload.artisan_address.strip()
    if payload.artisan_ice is not None:
        env["ARTISAN_ICE"] = payload.artisan_ice.strip()
    if payload.artisan_rib is not None:
        env["ARTISAN_RIB"] = payload.artisan_rib.strip()
    if payload.artisan_swift is not None:
        env["ARTISAN_SWIFT"] = payload.artisan_swift.strip()

    lines = [
        "# Atlas Craft Radar local environment configuration (never commit to Git)",
        f"GOOGLE_MAPS_API_KEY={env.get('GOOGLE_MAPS_API_KEY', '')}",
        f"ALLOWED_ORIGINS={env.get('ALLOWED_ORIGINS', 'http://localhost:5173,http://127.0.0.1:5173')}",
        f"ARTISAN_BRAND_NAME={env.get('ARTISAN_BRAND_NAME', 'The Marrakech Collective')}",
        f"ARTISAN_LEGAL_NAME={env.get('ARTISAN_LEGAL_NAME', 'AUTO-ENTREPRENEUR : HASSAN TIGUIDDA')}",
        f"ARTISAN_ADDRESS={env.get('ARTISAN_ADDRESS', 'Les portes de Marrakech Zone 16 imm 118 app 03, Marrakech')}",
        f"ARTISAN_CITY={env.get('ARTISAN_CITY', 'Marrakech, Morocco')}",
        f"ARTISAN_ICE={env.get('ARTISAN_ICE', '1161674000043')}",
        f"ARTISAN_TAX_NOTE={env.get('ARTISAN_TAX_NOTE', 'Montant en dirhams exonéré de la TVA (Art 91 - II - 1° du Code Général des Impôts)')}",
        f"ARTISAN_WHATSAPP={env.get('ARTISAN_WHATSAPP', '+212 632 155 430')}",
        f"ARTISAN_EMAIL={env.get('ARTISAN_EMAIL', 'tiguidda76@gmail.com')}",
        f"ARTISAN_INSTAGRAM={env.get('ARTISAN_INSTAGRAM', '')}",
        f"ARTISAN_RIB={env.get('ARTISAN_RIB', '')}",
        f"ARTISAN_SWIFT={env.get('ARTISAN_SWIFT', '')}",
    ]
    ENV_PATH.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return {"status": "saved", "google_places_configured": bool(env.get("GOOGLE_MAPS_API_KEY"))}


# ---------------------------------------------------------------------------
# Catalogue Endpoints (151 Categorized Cards of The Marrakech Collective)
# ---------------------------------------------------------------------------

def load_catalogue() -> List[Dict[str, Any]]:
    if not CATALOGUE_PATH.exists():
        return []
    return json.loads(CATALOGUE_PATH.read_text(encoding="utf-8-sig"))


def save_catalogue(items: List[Dict[str, Any]]) -> None:
    payload = json.dumps(items, indent=2, ensure_ascii=False)
    CATALOGUE_PATH.write_text(payload, encoding="utf-8")
    # Sync to frontend src/data and public showroom website if present
    for target in [
        BASE_DIR.parent / "src" / "data" / "catalogue.json",
        BASE_DIR.parent.parent / "marrakech-collective-catalogue" / "src" / "data" / "catalogue.json",
    ]:
        if target.parent.exists():
            target.write_text(payload, encoding="utf-8")


def save_uploaded_craft_image(image_data_url: str, card_id: str) -> str:
    """Decode a base64 data URL and save into public/catalogue (and public showroom)."""
    if not image_data_url or not image_data_url.startswith("data:image/"):
        return ""
    header, b64_data = image_data_url.split(",", 1)
    ext = "png" if "png" in header else ("webp" if "webp" in header else "jpg")
    raw_bytes = base64.b64decode(b64_data)
    filename = f"{card_id}-{uuid.uuid4().hex[:6]}.{ext}"
    for pub_dir in [
        BASE_DIR.parent / "public" / "catalogue",
        BASE_DIR.parent.parent / "marrakech-collective-catalogue" / "public" / "catalogue",
    ]:
        if pub_dir.exists():
            (pub_dir / filename).write_bytes(raw_bytes)
    return f"/catalogue/{filename}"


def format_price_display(min_p: Optional[float], max_p: Optional[float]) -> str:
    if min_p is not None and max_p is not None and max_p > min_p:
        return f"{int(min_p) if min_p == int(min_p) else min_p} € – {int(max_p) if max_p == int(max_p) else max_p} €"
    if min_p is not None:
        return f"From {int(min_p) if min_p == int(min_p) else min_p} €"
    return "On Request (Made to Order)"


@app.get("/api/catalogue")
def get_catalogue(
    category: Optional[str] = None,
    q: Optional[str] = None,
    max_price: Optional[float] = None,
):
    items = load_catalogue()
    filtered = items
    if category and category != "All":
        filtered = [i for i in filtered if i.get("category") == category]
    if q:
        ql = q.lower()
        filtered = [
            i for i in filtered
            if ql in (i.get("title_en") or "").lower()
            or ql in (i.get("title_fr") or "").lower()
            or ql in (i.get("description") or "").lower()
            or ql in " ".join(i.get("skus", [])).lower()
            or ql in (i.get("card_number") or "").lower()
        ]
    if max_price is not None:
        filtered = [
            i for i in filtered
            if i.get("min_price_eur") is None or i["min_price_eur"] <= max_price
        ]

    # Category summary across full catalog
    cat_counts: Dict[str, int] = {}
    for item in items:
        c = item.get("category", "Home Decor & Objects")
        cat_counts[c] = cat_counts.get(c, 0) + 1

    return {
        "total": len(items),
        "filtered_count": len(filtered),
        "categories": [{"name": k, "count": v} for k, v in sorted(cat_counts.items(), key=lambda x: -x[1])],
        "items": filtered,
    }


@app.post("/api/catalogue")
def create_catalogue_item(payload: CatalogueCreate):
    items = load_catalogue()
    next_idx = max((int(i.get("index", 0)) for i in items), default=0) + 1
    card_id = f"mc-{next_idx:03d}"
    web_image = payload.web_image or "/catalogue/card-001.jpg"
    if payload.image_data_url:
        saved_path = save_uploaded_craft_image(payload.image_data_url, card_id)
        if saved_path:
            web_image = saved_path

    new_item = {
        "id": card_id,
        "index": next_idx,
        "card_number": payload.card_number.strip() or f"N° {next_idx}",
        "volume": "The Marrakech Collective",
        "title_fr": (payload.title_fr or payload.title_en).strip().upper(),
        "title_en": payload.title_en.strip(),
        "category": payload.category.strip() or "Home Decor & Objects",
        "description": payload.description.strip()
        or f"{payload.title_en.strip()}. Handcrafted to order in Marrakech with partner master artisans for medium & bulk B2B orders.",
        "skus": [s.strip() for s in payload.skus if s.strip()],
        "min_price_eur": payload.min_price_eur,
        "max_price_eur": payload.max_price_eur,
        "price_display": format_price_display(payload.min_price_eur, payload.max_price_eur),
        "web_image": web_image,
        "source_filename": web_image.split("/")[-1],
        "has_ocr": False,
    }
    items.insert(0, new_item)
    save_catalogue(items)
    return {"status": "created", "item": new_item}


@app.patch("/api/catalogue/{card_id}")
def update_catalogue_item(card_id: str, payload: CatalogueUpdate):
    items = load_catalogue()
    for item in items:
        if item.get("id") == card_id:
            if payload.title_fr is not None:
                item["title_fr"] = payload.title_fr
            if payload.title_en is not None:
                item["title_en"] = payload.title_en
            if payload.category is not None:
                item["category"] = payload.category
            if payload.card_number is not None:
                item["card_number"] = payload.card_number
            if payload.min_price_eur is not None:
                item["min_price_eur"] = payload.min_price_eur
            if payload.max_price_eur is not None:
                item["max_price_eur"] = payload.max_price_eur
            if payload.min_price_eur is not None or payload.max_price_eur is not None:
                item["price_display"] = format_price_display(item.get("min_price_eur"), item.get("max_price_eur"))
            if payload.skus is not None:
                item["skus"] = payload.skus
            if payload.description is not None:
                item["description"] = payload.description
            if payload.image_data_url:
                saved_path = save_uploaded_craft_image(payload.image_data_url, card_id)
                if saved_path:
                    item["web_image"] = saved_path
            elif payload.web_image is not None:
                item["web_image"] = payload.web_image
            save_catalogue(items)
            return {"status": "updated", "item": item}
    raise HTTPException(status_code=404, detail="Catalogue card not found")


@app.delete("/api/catalogue/{card_id}")
def delete_catalogue_item(card_id: str):
    items = load_catalogue()
    new_items = [i for i in items if i.get("id") != card_id]
    if len(new_items) == len(items):
        raise HTTPException(status_code=404, detail="Catalogue card not found")
    save_catalogue(new_items)
    return {"status": "deleted", "id": card_id, "remaining": len(new_items)}


@app.post("/api/catalogue/publish-online")
def publish_catalogue_online():
    """Syncs catalogue.json and deploys the public showroom website live to Vercel."""
    items = load_catalogue()
    save_catalogue(items)
    public_site_dir = BASE_DIR.parent.parent / "marrakech-collective-catalogue"
    if not public_site_dir.exists():
        raise HTTPException(status_code=404, detail="Public catalogue website folder not found.")

    try:
        proc = subprocess.run(
            "vercel --prod --yes",
            cwd=str(public_site_dir),
            shell=True,
            capture_output=True,
            text=True,
            timeout=180,
        )
        if proc.returncode != 0:
            raise HTTPException(status_code=500, detail=proc.stderr or proc.stdout or "Vercel deploy failed")
        return {
            "status": "published",
            "count": len(items),
            "url": "https://marrakech-collective-catalogue.vercel.app",
        }
    except subprocess.TimeoutExpired:
        raise HTTPException(status_code=504, detail="Vercel publish timed out.")


# ---------------------------------------------------------------------------
# Prospects CRM Endpoints (Scales cleanly to 10,000+ European Leads)
# ---------------------------------------------------------------------------

@app.get("/api/prospects")
def list_prospects(
    country: Optional[str] = None,
    client_type: Optional[str] = None,
    category: Optional[str] = None,
    stage: Optional[str] = None,
    q: Optional[str] = None,
    min_score: int = Query(0, ge=0, le=100),
):
    conn = get_conn()
    rows = conn.execute("SELECT * FROM prospects ORDER BY fit_score DESC, created_at DESC").fetchall()
    conn.close()

    all_leads = [row_to_prospect(r) for r in rows]
    filtered = []
    ql = (q or "").strip().lower()

    for lead in all_leads:
        if country and country != "All" and lead["country"] != country:
            continue
        if client_type and client_type != "All" and lead["client_type"] != client_type:
            continue
        if stage and stage != "All" and lead["stage"] != stage:
            continue
        if lead.get("fit_score", 0) < min_score:
            continue
        if category and category != "All" and category not in (lead.get("categories") or []):
            continue
        if ql:
            hay = f"{lead['name']} {lead['city']} {lead['country']} {lead['focus_notes']} {lead['website']} {lead['email']}".lower()
            if ql not in hay:
                continue
        filtered.append(lead)

    # Radar Analytics Summary
    by_country: Dict[str, int] = {}
    by_type: Dict[str, int] = {}
    by_stage: Dict[str, int] = {}
    by_category: Dict[str, int] = {}

    for lead in all_leads:
        by_country[lead["country"]] = by_country.get(lead["country"], 0) + 1
        by_type[lead["client_type"]] = by_type.get(lead["client_type"], 0) + 1
        by_stage[lead["stage"]] = by_stage.get(lead["stage"], 0) + 1
        for c in lead.get("categories", []):
            by_category[c] = by_category.get(c, 0) + 1

    return {
        "total": len(all_leads),
        "filtered_count": len(filtered),
        "analytics": {
            "by_country": [{"name": k, "count": v} for k, v in sorted(by_country.items(), key=lambda x: -x[1])],
            "by_type": [{"name": k, "count": v} for k, v in sorted(by_type.items(), key=lambda x: -x[1])],
            "by_stage": by_stage,
            "by_category": [{"name": k, "count": v} for k, v in sorted(by_category.items(), key=lambda x: -x[1])],
            "high_fit_count": sum(1 for l in all_leads if l.get("fit_score", 0) >= 90),
            "contacted_count": sum(1 for l in all_leads if l.get("stage") != "New"),
        },
        "items": filtered,
    }


@app.post("/api/prospects")
def create_prospect(payload: ProspectCreate):
    conn = get_conn()
    # Deduplicate by place_id or exact name+country
    if payload.place_id:
        existing = conn.execute("SELECT * FROM prospects WHERE place_id = ?", (payload.place_id,)).fetchone()
        if existing:
            conn.close()
            return {"status": "exists", "item": row_to_prospect(existing)}

    existing_name = conn.execute(
        "SELECT * FROM prospects WHERE lower(name) = lower(?) AND lower(country) = lower(?)",
        (payload.name, payload.country),
    ).fetchone()
    if existing_name:
        conn.close()
        return {"status": "exists", "item": row_to_prospect(existing_name)}

    lead_id = f"lead-{uuid.uuid4().hex[:8]}"
    now = datetime.now(timezone.utc).isoformat()
    conn.execute(
        """
        INSERT INTO prospects (
            id, name, country, city, client_type, website, email, phone,
            instagram, place_id, google_maps_uri, categories_json,
            focus_notes, fit_score, language, stage, source, notes, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            lead_id,
            payload.name,
            payload.country,
            payload.city,
            payload.client_type,
            payload.website,
            payload.email,
            payload.phone,
            payload.instagram,
            payload.place_id,
            payload.google_maps_uri,
            json.dumps(payload.categories, ensure_ascii=False),
            payload.focus_notes,
            payload.fit_score,
            payload.language,
            payload.stage,
            payload.source,
            payload.notes,
            now,
        ),
    )
    conn.commit()
    row = conn.execute("SELECT * FROM prospects WHERE id = ?", (lead_id,)).fetchone()
    conn.close()
    return {"status": "created", "item": row_to_prospect(row)}


@app.patch("/api/prospects/{lead_id}")
def update_prospect(lead_id: str, payload: ProspectUpdate):
    conn = get_conn()
    existing = conn.execute("SELECT * FROM prospects WHERE id = ?", (lead_id,)).fetchone()
    if not existing:
        conn.close()
        raise HTTPException(status_code=404, detail="Prospect not found")

    updates: Dict[str, Any] = {}
    for field in [
        "name", "country", "city", "client_type", "website", "email",
        "phone", "instagram", "focus_notes", "fit_score", "language",
        "stage", "notes", "last_contacted_at",
    ]:
        val = getattr(payload, field)
        if val is not None:
            updates[field] = val
    if payload.categories is not None:
        updates["categories_json"] = json.dumps(payload.categories, ensure_ascii=False)

    if updates:
        set_clause = ", ".join(f"{k} = ?" for k in updates.keys())
        conn.execute(f"UPDATE prospects SET {set_clause} WHERE id = ?", (*updates.values(), lead_id))
        conn.commit()

    row = conn.execute("SELECT * FROM prospects WHERE id = ?", (lead_id,)).fetchone()
    conn.close()
    return {"status": "updated", "item": row_to_prospect(row)}


@app.delete("/api/prospects/{lead_id}")
def delete_prospect(lead_id: str):
    conn = get_conn()
    conn.execute("DELETE FROM prospects WHERE id = ?", (lead_id,))
    conn.commit()
    conn.close()
    return {"status": "deleted", "id": lead_id}


@app.get("/api/prospects/export-csv")
def export_prospects_csv():
    conn = get_conn()
    rows = conn.execute("SELECT * FROM prospects ORDER BY fit_score DESC").fetchall()
    conn.close()
    leads = [row_to_prospect(r) for r in rows]

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow([
        "Name", "Country", "City", "Client Type", "Website", "Email", "Phone",
        "Instagram", "Categories", "Fit Score", "Language", "Stage", "Focus Notes", "Notes", "Source",
    ])
    for l in leads:
        writer.writerow([
            l["name"], l["country"], l["city"], l["client_type"], l["website"],
            l["email"], l["phone"], l["instagram"], "; ".join(l.get("categories", [])),
            l["fit_score"], l["language"], l["stage"], l["focus_notes"], l["notes"], l["source"],
        ])

    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=atlas_craft_radar_prospects.csv"},
    )


class CsvImportRequest(BaseModel):
    csv_text: str


@app.post("/api/prospects/import-csv")
async def import_prospects_csv(payload: CsvImportRequest):
    content = payload.csv_text.lstrip("\ufeff")
    reader = csv.DictReader(io.StringIO(content))
    conn = get_conn()
    now = datetime.now(timezone.utc).isoformat()
    added = 0
    skipped = 0

    for row in reader:
        name = (row.get("Name") or row.get("name") or "").strip()
        if not name:
            continue
        country = (row.get("Country") or row.get("country") or "Europe").strip()
        exists = conn.execute(
            "SELECT 1 FROM prospects WHERE lower(name) = lower(?) AND lower(country) = lower(?)",
            (name, country),
        ).fetchone()
        if exists:
            skipped += 1
            continue

        raw_cats = row.get("Categories") or row.get("categories") or ""
        cats = [c.strip() for c in raw_cats.replace("|", ";").split(";") if c.strip()]
        try:
            score = int(row.get("Fit Score") or row.get("fit_score") or 82)
        except Exception:
            score = 82

        conn.execute(
            """
            INSERT INTO prospects (
                id, name, country, city, client_type, website, email, phone,
                instagram, categories_json, focus_notes, fit_score, language,
                stage, source, notes, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                f"csv-{uuid.uuid4().hex[:8]}",
                name,
                country,
                (row.get("City") or row.get("city") or "").strip(),
                (row.get("Client Type") or row.get("client_type") or "Physical Boutique").strip(),
                (row.get("Website") or row.get("website") or "").strip(),
                (row.get("Email") or row.get("email") or "").strip(),
                (row.get("Phone") or row.get("phone") or "").strip(),
                (row.get("Instagram") or row.get("instagram") or "").strip(),
                json.dumps(cats, ensure_ascii=False),
                (row.get("Focus Notes") or row.get("focus_notes") or "").strip(),
                max(0, min(100, score)),
                (row.get("Language") or row.get("language") or "en").strip().lower(),
                (row.get("Stage") or row.get("stage") or "New").strip(),
                "CSV Import",
                (row.get("Notes") or row.get("notes") or "").strip(),
                now,
            ),
        )
        added += 1

    conn.commit()
    conn.close()
    return {"status": "imported", "added": added, "skipped_duplicates": skipped}


# ---------------------------------------------------------------------------
# Google Places API (New) Live Server-Side Proxy
# Strictly follows Places API (New) Web Service rules:
# - Uses POST https://places.googleapis.com/v1/places:searchText
# - Explicit X-Goog-FieldMask (no wildcard *)
# - Includes X-Goog-Maps-Solution-ID: gmp_git_agentskills_v1
# - Halts cleanly on 400 / 403 / 429 with zero automatic retries
# - Live on-demand lookup only (no bulk scraping/permanent caching of Places fields)
# ---------------------------------------------------------------------------

PLACES_TEXT_SEARCH_URL = "https://places.googleapis.com/v1/places:searchText"
PLACES_FIELD_MASK = (
    "places.id,places.displayName,places.formattedAddress,"
    "places.websiteUri,places.internationalPhoneNumber,"
    "places.rating,places.userRatingCount,places.googleMapsUri,"
    "places.primaryTypeDisplayName,nextPageToken"
)


def infer_craft_categories_from_text(text: str) -> List[str]:
    low = text.lower()
    cats: List[str] = []
    rules = [
        ("Rugs & Textiles", ["rug", "carpet", "kilim", "berber", "tapis", "teppich", "alfombra", "textile", "linen", "cushion"]),
        ("Ceramics & Pottery", ["ceramic", "pottery", "tamegroute", "zellige", "céramique", "keramik", "cerámica", "terracotta"]),
        ("Lighting & Pendants", ["lamp", "light", "lantern", "luminaire", "lámpara", "lampe", "brass", "raffia", "pendant"]),
        ("Baskets & Straw Bags", ["basket", "straw", "wicker", "rattan", "vannerie", "panier", "capazo", "palm", "doum"]),
        ("Wooden Tableware & Trays", ["wood", "olive", "tray", "bowl", "tableware", "vaisselle", "bois"]),
        ("Furniture & Tables", ["furniture", "mobilier", "möbel", "muebles", "table", "chair", "bench", "stool"]),
        ("Leather & Poufs", ["leather", "pouf", "ottoman", "cuir", "leder", "cuero", "babouche"]),
        ("Mirrors & Wall Decor", ["mirror", "miroir", "spiegel", "wall", "decor", "concept store", "homeware", "interior", "boutique"]),
    ]
    for cat, keywords in rules:
        if any(kw in low for kw in keywords):
            cats.append(cat)
    return cats or ["Home Decor & Objects", "Ceramics & Pottery", "Lighting & Pendants"]


@app.post("/api/places/search")
async def search_places_live(req: PlacesSearchRequest):
    api_key = get_google_maps_api_key()
    if not api_key:
        raise HTTPException(
            status_code=400,
            detail={
                "code": "API_KEY_MISSING",
                "message": "GOOGLE_MAPS_API_KEY is not configured yet. Add a Maps Demo Key or Production Places API (New) key in Settings.",
                "demo_key_url": "https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentskills_v1",
                "console_url": "https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentskills_v1",
            },
        )

    body: Dict[str, Any] = {
        "textQuery": req.query.strip(),
        "pageSize": req.page_size,
        "languageCode": req.language_code,
    }
    if req.country_code:
        body["regionCode"] = req.country_code.upper()
    if req.page_token:
        body["pageToken"] = req.page_token

    headers = {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": api_key,
        "X-Goog-FieldMask": PLACES_FIELD_MASK,
        "X-Goog-Maps-Solution-ID": "gmp_git_agentskills_v1",
    }

    # Single request only — no automatic retry on 400 / 403 / 429 per Google Maps Platform guardrails
    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.post(PLACES_TEXT_SEARCH_URL, headers=headers, json=body)

    if resp.status_code in (400, 403, 429):
        try:
            err_body = resp.json()
        except Exception:
            err_body = {"raw": resp.text}
        raise HTTPException(
            status_code=resp.status_code,
            detail={
                "code": f"PLACES_HTTP_{resp.status_code}",
                "message": "Google Places API (New) returned an error. Halted without retrying — check your API key, enabled APIs (Places API New), or daily quota.",
                "upstream": err_body,
            },
        )
    if resp.status_code >= 400:
        raise HTTPException(status_code=resp.status_code, detail=resp.text)

    data = resp.json()
    raw_places = data.get("places", [])
    results = []

    for p in raw_places:
        name = (p.get("displayName") or {}).get("text", "Unnamed Shop")
        primary_type = (p.get("primaryTypeDisplayName") or {}).get("text", "Home Goods Store")
        rating = p.get("rating")
        review_count = p.get("userRatingCount") or 0
        website = p.get("websiteUri") or ""
        # Compute B2B Fit Score on-the-fly (not persisted unless user saves CRM entry)
        score = 72
        if website:
            score += 10
        if rating and rating >= 4.4:
            score += 8
        if review_count >= 25:
            score += 6
        if any(k in (name + " " + req.query).lower() for k in ["morocc", "maroc", "berber", "boho", "orient", "concept", "artisan", "craft", "interior", "decor", "ceramic", "rug"]):
            score += 4
        score = min(98, score)

        results.append({
            "place_id": p.get("id", ""),
            "name": name,
            "address": p.get("formattedAddress", ""),
            "primary_type": primary_type,
            "website": website,
            "phone": p.get("internationalPhoneNumber", ""),
            "rating": rating,
            "user_rating_count": review_count,
            "google_maps_uri": p.get("googleMapsUri", ""),
            "suggested_categories": infer_craft_categories_from_text(f"{name} {primary_type} {req.query}"),
            "fit_score": score,
        })

    return {
        "query": req.query,
        "count": len(results),
        "next_page_token": data.get("nextPageToken"),
        "places": results,
    }


@app.get("/api/places/details/{place_id}")
async def refresh_place_details(place_id: str):
    """On-demand refresh of a single Place ID via Places API (New)."""
    api_key = get_google_maps_api_key()
    if not api_key:
        raise HTTPException(status_code=400, detail="GOOGLE_MAPS_API_KEY is not configured.")

    headers = {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": api_key,
        "X-Goog-FieldMask": "id,displayName,formattedAddress,websiteUri,internationalPhoneNumber,rating,userRatingCount,googleMapsUri",
        "X-Goog-Maps-Solution-ID": "gmp_git_agentskills_v1",
    }
    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.get(f"https://places.googleapis.com/v1/places/{place_id}", headers=headers)

    if resp.status_code >= 400:
        raise HTTPException(status_code=resp.status_code, detail=resp.text)
    return resp.json()


# ---------------------------------------------------------------------------
# Multilingual Outreach Generator (Marrakech Craft Sourcing & Made-to-Order B2B)
# ---------------------------------------------------------------------------

@app.post("/api/outreach/generate")
def generate_outreach(req: OutreachGenerateRequest):
    env = load_env_file()
    brand = env.get("ARTISAN_BRAND_NAME", "The Marrakech Collective")
    legal_name = env.get("ARTISAN_LEGAL_NAME", "AUTO-ENTREPRENEUR : HASSAN TIGUIDDA")
    whatsapp = env.get("ARTISAN_WHATSAPP", "+212 632 155 430")
    email = env.get("ARTISAN_EMAIL", "tiguidda76@gmail.com")
    ig = env.get("ARTISAN_INSTAGRAM", "")
    ig_part = f" | IG: {ig}" if ig else ""
    sig = f"Hassan Tiguidda — {brand} (Marrakech, Morocco)\nWhatsApp / Tel: {whatsapp} | Email: {email}{ig_part}"
    cats_text = ", ".join(req.categories[:3]) if req.categories else "Moroccan handmade crafts"
    skus_line = f"\nHighlighted Catalogue Refs: {', '.join(req.selected_skus[:6])}" if req.selected_skus else ""
    focus = req.custom_focus or cats_text

    lang = (req.language or "en").lower()
    if lang == "fr":
        subject = f"Sourcing & créations artisanales du Maroc · {brand}"
        body = (
            f"Bonjour l'équipe de {req.prospect_name},\n\n"
            f"Nous apprécions beaucoup la sélection de {req.prospect_name}, notamment autour de : {focus}.\n\n"
            f"Basés à Marrakech ({brand}), nous accompagnons les boutiques, décorateurs et grossistes en {req.country} dans le sourcing et la création de collections artisanales marocaines "
            f"(luminaires en fibre naturelle et laiton, vannerie & cabas, arts de la table en bois et céramique, tapis berbères, décoration), en lien direct avec notre réseau de maîtres artisans locaux.\n\n"
            f"Notre fonctionnement :\n"
            f"• Fabrication à la commande (sans stock) : délai habituel de 2 à 3 semaines selon les pièces et les volumes, hors transport\n"
            f"• Commandes de moyennes à grandes quantités avec tarifs professionnels dégressifs en EUR (€)\n"
            f"• Accompagnement complet & expédition organisée vers {req.country} sur devis{skus_line}\n\n"
            f"Souhaitez-vous consulter notre catalogue de référence ({cats_text}) ou recevoir un devis personnalisé selon vos quantités ?\n\n"
            f"Bien cordialement,\n{sig}"
        )
    elif lang == "es":
        subject = f"Sourcing y colecciones artesanales de Marruecos · {brand}"
        body = (
            f"Hola equipo de {req.prospect_name},\n\n"
            f"Nos encanta vuestra selección en {req.prospect_name}, especialmente en {focus}.\n\n"
            f"Con sede en Marrakech, en {brand} colaboramos con boutiques y mayoristas en {req.country} para el sourcing y producción bajo pedido de decoración artesanal marroquí "
            f"(lámparas de fibra natural y latón, cestería, madera natural, cerámica, alfombras bereberes y decoración) junto a nuestra red local de maestros artesanos.\n\n"
            f"• Fabricación bajo pedido (sin stock): plazo habitual de producción de 2 a 3+ semanas según piezas y cantidades, antes del envío\n"
            f"• Enfoque en pedidos B2B medianos y al por mayor con precios orientativos en EUR (€) ajustados por volumen\n"
            f"• Control de calidad y envío internacional a {req.country} presupuestado según volumen y destino{skus_line}\n\n"
            f"¿Podemos compartir nuestro catálogo de referencia y preparar un presupuesto según vuestras cantidades?\n\n"
            f"Un cordial saludo,\n{sig}"
        )
    elif lang == "de":
        subject = f"Marokkanisches Handwerk & Sourcing auf Bestellung · {brand}"
        body = (
            f"Hallo Team von {req.prospect_name},\n\n"
            f"uns gefällt Ihre kuratierte Auswahl bei {req.prospect_name} sehr – besonders im Bereich {focus}.\n\n"
            f"Mit Sitz in Marrakesch unterstützt {brand} Boutiquen, Interior-Studios und Großhändler beim Sourcing und der Auftragsfertigung marokkanischer Wohnaccessoires "
            f"(Naturfaser- & Messinglampen, Korbtaschen, Olivenholz, Keramik, Berberteppiche und Deko) über unser Netzwerk lokaler Meisterhandwerker.\n\n"
            f"• Auftragsfertigung (kein Lagerbestand): übliche Produktionszeit 2–3+ Wochen je nach Modell und Menge, zuzüglich Versand\n"
            f"• Fokus auf mittlere und größere B2B-Bestellungen mit mengenabhängigen EUR-Konditionen\n"
            f"• Qualitätskontrolle & organisierter Versand nach {req.country} auf Anfrage{skus_line}\n\n"
            f"Dürfen wir Ihnen unseren Referenzkatalog zusenden und ein individuelles Angebot erstellen?\n\n"
            f"Herzliche Grüße,\n{sig}"
        )
    elif lang == "it":
        subject = f"Sourcing e collezioni artigianali dal Marocco · {brand}"
        body = (
            f"Buongiorno team di {req.prospect_name},\n\n"
            f"apprezziamo molto la selezione di {req.prospect_name}, in particolare per {focus}.\n\n"
            f"Con sede a Marrakech, {brand} affianca boutique, interior designer e grossisti nel sourcing e nella produzione su ordinazione di artigianato marocchino "
            f"(lampade in fibra naturale e ottone, cesteria, vassoi in legno naturale, ceramiche, tappeti berberi) con la nostra rete di maestri artigiani locali.\n\n"
            f"• Produzione su ordinazione (senza magazzino): tempi abituali di 2–3+ settimane in base ai modelli e ai volumi, prima della spedizione\n"
            f"• Ordini B2B di medio e grande volume con prezzi indicativi in EUR (€) calibrati sulle quantità\n"
            f"• Controllo qualità e spedizione internazionale in {req.country} su preventivo{skus_line}\n\n"
            f"Possiamo inviarvi il nostro catalogo di riferimento per preparare un preventivo su misura?\n\n"
            f"Cordiali saluti,\n{sig}"
        )
    elif lang == "nl":
        subject = f"Marokkaans handwerk & sourcing op bestelling · {brand}"
        body = (
            f"Hallo team van {req.prospect_name},\n\n"
            f"wat een prachtige collectie bij {req.prospect_name}, vooral op het gebied van {focus}.\n\n"
            f"Vanuit Marrakech ondersteunt {brand} boetieks, interieurstudio's en groothandels bij het sourcen en op bestelling produceren van Marokkaans handwerk "
            f"(natuurvezel- & messinglampen, rieten tassen, houten schalen, keramiek en Berberkleden) via ons netwerk van lokale meester-ambachtslieden.\n\n"
            f"• Productie op bestelling (geen voorraad): gebruikelijke productietijd 2–3+ weken afhankelijk van modellen en aantallen, exclusief transport\n"
            f"• Gericht op middelgrote en grote B2B-bestellingen met volumegerichte EUR-tarieven\n"
            f"• Kwaliteitscontrole & internationaal transport naar {req.country} op offerte{skus_line}\n\n"
            f"Mogen wij u onze referentiecatalogus toesturen voor een offerte op maat?\n\n"
            f"Met vriendelijke groet,\n{sig}"
        )
    else:
        subject = f"Moroccan Craft Sourcing & Made-to-Order Collections · {brand}"
        body = (
            f"Hello {req.prospect_name} Team,\n\n"
            f"We admire the curated collection at {req.prospect_name}, especially your focus on {focus}.\n\n"
            f"Based in Marrakech, {brand} partners with European boutiques, wholesalers, and interior studios to source and develop handcrafted Moroccan homeware and decor "
            f"(natural doum & brass lighting, handwoven straw bags & basketry, natural wood tableware, ceramics, Berber rugs, mirrors & leather goods) through our vetted network of local master artisans.\n\n"
            f"How we work:\n"
            f"• Made to order (no off-the-shelf stock): handcrafted upon order confirmation (typical 2 to 3+ weeks production depending on pieces & volume, prior to shipping)\n"
            f"• Focused on medium & bulk B2B orders with volume-adjusted indicative EUR pricing\n"
            f"• End-to-end coordination & organized export shipping to {req.country} quoted per order{skus_line}\n\n"
            f"Would you like us to share our categorized reference lookbook ({cats_text}) or prepare a tailored quote based on your estimated quantities?\n\n"
            f"Warm regards,\n{sig}"
        )

    return {"subject": subject, "body": body, "language": lang}


# ---------------------------------------------------------------------------
# Billing & Facturation Endpoints (Auto-Entrepreneur Hassan Tiguidda)
# ---------------------------------------------------------------------------

def row_to_invoice(row: sqlite3.Row) -> Dict[str, Any]:
    d = dict(row)
    try:
        d["items"] = json.loads(d.pop("items_json", "[]") or "[]")
    except Exception:
        d["items"] = []
    d["include_bank"] = bool(d.get("include_bank", 1))
    return d


@app.get("/api/invoices")
def list_invoices():
    conn = get_conn()
    rows = conn.execute("SELECT * FROM invoices ORDER BY created_at DESC").fetchall()
    conn.close()
    items = [row_to_invoice(r) for r in rows]
    total_eur = sum(i["total_amount"] for i in items if i["currency"] == "EUR")
    paid_eur = sum(i["total_amount"] for i in items if i["currency"] == "EUR" and i["status"] == "Paid")
    pending_eur = sum(i["total_amount"] for i in items if i["currency"] == "EUR" and i["status"] in ("Sent", "Deposit Paid"))
    return {
        "total_count": len(items),
        "summary": {
            "total_eur": round(total_eur, 2),
            "paid_eur": round(paid_eur, 2),
            "pending_eur": round(pending_eur, 2),
        },
        "items": items,
    }


@app.post("/api/invoices")
def create_invoice(payload: InvoiceCreate):
    conn = get_conn()
    now = datetime.now(timezone.utc)
    count = conn.execute("SELECT COUNT(*) FROM invoices").fetchone()[0]
    prefix = "DEV" if "Devis" in payload.doc_type else ("PRO" if "Proforma" in payload.doc_type else "FAC")
    inv_num = payload.invoice_number or f"{prefix}-{now.strftime('%Y%m')}-{count + 1:03d}"
    inv_id = f"inv-{uuid.uuid4().hex[:8]}"
    subtotal = sum(max(0, it.qty) * max(0.0, it.unit_price) for it in payload.items)
    total = max(0.0, round(subtotal + payload.shipping_cost - payload.discount, 2))
    issue_date = payload.issue_date or now.strftime("%Y-%m-%d")

    conn.execute(
        """
        INSERT INTO invoices (
            id, invoice_number, doc_type, client_name, client_country, client_address,
            client_email, currency, items_json, shipping_cost, discount, total_amount,
            status, issue_date, due_date, include_bank, notes, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            inv_id,
            inv_num,
            payload.doc_type,
            payload.client_name,
            payload.client_country,
            payload.client_address,
            payload.client_email,
            payload.currency,
            json.dumps([it.model_dump() for it in payload.items], ensure_ascii=False),
            payload.shipping_cost,
            payload.discount,
            total,
            payload.status,
            issue_date,
            payload.due_date,
            1 if payload.include_bank else 0,
            payload.notes,
            now.isoformat(),
        ),
    )
    conn.commit()
    row = conn.execute("SELECT * FROM invoices WHERE id = ?", (inv_id,)).fetchone()
    conn.close()
    return {"status": "created", "item": row_to_invoice(row)}


@app.patch("/api/invoices/{inv_id}")
def update_invoice_status(inv_id: str, payload: InvoiceStatusUpdate):
    conn = get_conn()
    existing = conn.execute("SELECT * FROM invoices WHERE id = ?", (inv_id,)).fetchone()
    if not existing:
        conn.close()
        raise HTTPException(status_code=404, detail="Invoice not found")
    conn.execute("UPDATE invoices SET status = ? WHERE id = ?", (payload.status, inv_id))
    conn.commit()
    row = conn.execute("SELECT * FROM invoices WHERE id = ?", (inv_id,)).fetchone()
    conn.close()
    return {"status": "updated", "item": row_to_invoice(row)}


@app.delete("/api/invoices/{inv_id}")
def delete_invoice(inv_id: str):
    conn = get_conn()
    conn.execute("DELETE FROM invoices WHERE id = ?", (inv_id,))
    conn.commit()
    conn.close()
    return {"status": "deleted", "id": inv_id}


# ---------------------------------------------------------------------------
# AI Team Multi-Agent Command Endpoint (Scout, Hermes, Curator, Logistics)
# ---------------------------------------------------------------------------

@app.post("/api/ai-team/assist")
def ai_team_assist(req: AiTeamRequest):
    env = load_env_file()
    brand = env.get("ARTISAN_BRAND_NAME", "The Marrakech Collective")
    wa = env.get("ARTISAN_WHATSAPP", "+212 632 155 430")
    em = env.get("ARTISAN_EMAIL", "tiguidda76@gmail.com")
    catalogue = load_catalogue()
    low = req.prompt.lower()
    lang = (req.language or "fr").lower()

    if req.agent == "curator":
        budget = req.budget_eur or 450.0
        # Match keywords from prompt against real 151-card catalogue
        matched = []
        for item in catalogue:
            hay = f"{item.get('title_en','')} {item.get('title_fr','')} {item.get('category','')} {item.get('description','')}".lower()
            score = sum(1 for tok in low.split() if len(tok) > 3 and tok in hay)
            if score > 0 or not matched:
                matched.append((score, item))
        matched.sort(key=lambda x: (-x[0], x[1].get("min_price_eur") or 40))
        top_items = [m[1] for m in matched[:8]]
        lines = [
            f"• {it['card_number']} — {it['title_en']} ({it['category']}) · {it['price_display']}"
            for it in top_items
        ]
        reply = (
            f"Catalogue Curator IA — Recommended Marrakech Reference Selection (~€{int(budget)}, Made to Order):\n\n"
            + "\n".join(lines)
            + f"\n\nTip: Pitch this as a curated medium/bulk assortment for {req.country} (handcrafted to order in 2–3+ weeks by partner artisans, shipping quoted per order)."
        )
        return {"agent": "curator", "reply": reply, "recommended_items": top_items}

    if req.agent == "logistics":
        reply = (
            f"Export & Logistics IA — Marrakech → {req.country} Playbook:\n\n"
            "0. Production Lead Time (Made to Order, No Stock):\n"
            "   • Pieces are fabricated on demand by partner artisans in Marrakech (typically 2–3+ weeks depending on models & volume, prior to shipping).\n"
            "1. Medium Air Shipments (1–30 kg):\n"
            "   • Carrier: DHL Express / FedEx International Priority / Chronopost Maroc (quoted per order based on volumetric weight).\n"
            "   • Best for: Straw bags, placemats, wooden trays, leather sconces, raffia mirrors.\n"
            "2. Bulk & Wholesale Orders (30 kg – Pallet / Groupage):\n"
            "   • Road freight groupage Marrakech → Tangier Med → Algeciras / Marseille / Paris / Benelux (transit & freight quoted per order, lowest cost per unit).\n"
            "   • Fragile ceramics & Zellige trays: Double-walled cartons + foam separation + wooden crate for pallets.\n"
            "3. Key Customs HS Codes (EU Import):\n"
            "   • Wooden tableware & trays: 4419.90 | Wicker/Doum baskets & bags: 4602.19\n"
            "   • Lamps & natural fiber lighting: 9405.19 / 9405.29 | Ceramic tableware/pottery: 6912.00 | Handwoven wool rugs: 5701.10\n"
            "4. Auto-Entrepreneur Documents:\n"
            "   • Commercial Invoice / Facture Proforma with ICE 1161674000043 + Art 91-II-1° CGI VAT exemption + Packing List.\n"
            "   • For orders > €6,000, EUR.1 movement certificate grants 0% customs duty under the EU–Morocco Association Agreement."
        )
        return {"agent": "logistics", "reply": reply, "recommended_items": []}

    if req.agent == "scout":
        reply = (
            f"Scout IA — High-Conversion Hunting Strategy for {req.country}:\n\n"
            f"Target Prompt: \"{req.prompt}\"\n\n"
            "1. Highest-Yield Search Angles in Live Places Scanner:\n"
            "   • Regional Homeware Wholesalers & Multi-Store Boutiques (best fit for medium & bulk made-to-order runs)\n"
            "   • Boutique Hotels, Interior Design Studios, Cafés & Beach Clubs (order lighting + wooden platters + woven furniture in volume)\n"
            "   • Independent Boho & Mediterranean Concept Stores (pitch seasonal assortments & custom collection development)\n"
            "2. Daily 15-Minute Routine:\n"
            "   • Scan 1 new city + niche → Save top 10 buyers with ≥ 4.4★ & active websites → Send 10 honest made-to-order sourcing pitches with selected catalogue cards."
        )
        return {"agent": "scout", "reply": reply, "recommended_items": []}

    # Default: Hermes IA (Closer & Prospect Reply Assistant)
    client = req.prospect_name or "Partner"
    if lang == "fr":
        reply = (
            f"Bonjour {client},\n\n"
            "Merci beaucoup pour votre retour !\n\n"
            "Concernant votre demande : basés à Marrakech, nous travaillons sur commande (sans stock) avec notre réseau de maîtres artisans marocains, principalement pour des commandes de moyennes à grandes quantités ou des projets dédiés.\n\n"
            "• Délai de fabrication : généralement 2 à 3 semaines selon les modèles et les quantités (hors transport)\n"
            f"• Expédition organisée depuis Marrakech vers {req.country} (groupage routier ou aérien chiffré sur devis selon volume et destination)\n"
            "• Facture Proforma établie en EUR (Auto-Entrepreneur ICE 1161674000043, exonéré de TVA)\n\n"
            "Partagez-moi simplement les références et quantités souhaitées et je vous prépare un devis précis (prix, délai de fabrication et transport).\n\n"
            f"Bien cordialement,\nHassan Tiguidda — {brand}\nWhatsApp: {wa} | Email: {em}"
        )
    else:
        reply = (
            f"Hello {client},\n\n"
            "Thank you so much for getting back to us!\n\n"
            "To answer your question: based in Marrakech, we work made-to-order (no off-the-shelf stock) through our vetted network of Moroccan master artisans, focusing primarily on medium and bulk B2B orders or custom collections.\n\n"
            "• Production lead time: typically 2 to 3+ weeks depending on the pieces and quantities (prior to shipping)\n"
            f"• Organized export shipping to {req.country} (road groupage or air freight quoted per order based on volume & destination)\n"
            "• Official Proforma Invoice in EUR (Auto-Entrepreneur ICE 1161674000043)\n\n"
            "Simply let me know which references and estimated quantities interest you and I'll prepare a tailored quote with exact production and shipping timelines.\n\n"
            f"Warm regards,\nHassan Tiguidda — {brand}\nWhatsApp: {wa} | Email: {em}"
        )
    return {"agent": "hermes", "reply": reply, "recommended_items": []}


# ---------------------------------------------------------------------------
# Website Contact Hunter v2 (Cloudflare decode + JSON-LD + EU Legal Pages + Craft Detection)
# ---------------------------------------------------------------------------

EMAIL_REGEX = re.compile(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}")
OBFUSCATED_EMAIL_REGEX = re.compile(r"([a-zA-Z0-9._%+-]+)\s*(?:\[at\]|\(at\)|\{at\}|\s+at\s+)\s*([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})", re.IGNORECASE)
MAILTO_REGEX = re.compile(r"mailto:([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})", re.IGNORECASE)
IG_REGEX = re.compile(r"https?://(?:www\.)?instagram\.com/([a-zA-Z0-9._]{2,35})/?", re.IGNORECASE)
WA_REGEX = re.compile(r"https?://(?:api\.whatsapp\.com/send\?phone=|wa\.me/)\+?([0-9]{8,16})", re.IGNORECASE)
JUNK_EMAIL_DOMAINS = (
    "sentry.io", "wixpress.com", "example.com", "domain.com", "email.com",
    "yoursite.com", "yourdomain.com", "wordpress.org", "w3.org", "schema.org",
    "shopify.com", "cloudflare.com", "googleapis.com", "gstatic.com", "gravatar.com",
    "klaviyo.com", "mailchimp.com", "sendinblue.com", "brevo.com", "hubspot.com",
    "prestashop.com", "woocommerce.com", "squarespace.com", "bigcommerce.com",
    "facebook.com", "instagram.com", "google.com", "apple.com", "stripe.com", "paypal.com",
)
JUNK_PREFIXES = ("noreply", "no-reply", "donotreply", "mailer-daemon", "postmaster", "abuse", "webmaster", "security", "privacy", "dpo", "rgpd", "gdpr")
JUNK_EXTENSIONS = (".png", ".jpg", ".jpeg", ".webp", ".svg", ".gif", ".css", ".js", ".woff", ".ttf", ".ico")


def _decode_cf_email(hex_str: str) -> str:
    try:
        r = int(hex_str[:2], 16)
        return "".join(chr(int(hex_str[i:i + 2], 16) ^ r) for i in range(2, len(hex_str), 2))
    except Exception:
        return ""


def _extract_emails_v2(html: str) -> List[str]:
    found: List[str] = []
    if not html:
        return found
    for m in re.findall(r'data-cfemail=["\']([0-9a-fA-F]{6,})["\']', html):
        dec = _decode_cf_email(m)
        if "@" in dec:
            found.append(dec)
    for m in re.findall(r"/cdn-cgi/l/email-protection#([0-9a-fA-F]{6,})", html):
        dec = _decode_cf_email(m)
        if "@" in dec:
            found.append(dec)
    for block in re.findall(r'<script[^>]+application/ld\+json[^>]*>([\s\S]*?)</script>', html, re.IGNORECASE):
        for em in re.findall(r'"email"\s*:\s*"([^"]+)"', block, re.IGNORECASE):
            found.append(em.replace("mailto:", "").replace("MAILTO:", ""))

    decoded = (
        html.replace("&#64;", "@").replace("&#x40;", "@").replace("&commat;", "@")
        .replace("&#46;", ".").replace("&#x2e;", ".").replace("%40", "@").replace("\\u0040", "@")
    )
    found.extend(MAILTO_REGEX.findall(decoded))
    found.extend(EMAIL_REGEX.findall(decoded))
    for u, d in OBFUSCATED_EMAIL_REGEX.findall(decoded):
        found.append(f"{u}@{d}")
    return found


def _clean_emails(raw_list: List[str], site_host: str = "") -> List[str]:
    host_root = re.sub(r"^www\.", "", site_host or "", flags=re.IGNORECASE).lower()
    seen = set()
    valid: List[str] = []
    for raw in raw_list:
        e = raw.strip().lower().replace("mailto:", "").strip(".,;:'\"<>()")
        if not e or e in seen or len(e) > 80 or "@" not in e:
            continue
        local, domain = e.split("@", 1)
        if not local or not domain or "." not in domain or ".." in local:
            continue
        if any(e.endswith(ext) for ext in JUNK_EXTENSIONS):
            continue
        if any(domain == j or domain.endswith(f".{j}") for j in JUNK_EMAIL_DOMAINS):
            continue
        if re.match(r"^\d{6,}$", local):
            continue
        seen.add(e)
        valid.append(e)

    preferred = ("wholesale", "b2b", "pro", "buying", "achat", "achats", "bonjour", "contact", "hello", "info", "sales", "shop", "boutique", "store", "service")

    def _score(em: str) -> int:
        loc, dom = em.split("@", 1)
        sc = 50
        if host_root and (dom == host_root or dom.endswith(f".{host_root}") or host_root.split(".")[0] in dom):
            sc += 40
        for idx, p in enumerate(preferred):
            if loc == p or loc.startswith(f"{p}.") or loc.startswith(f"{p}-") or loc.startswith(p):
                sc += 25 - min(20, idx)
                break
        if any(loc.startswith(jp) for jp in JUNK_PREFIXES):
            sc -= 60
        return sc

    valid.sort(key=_score, reverse=True)
    return [e for e in valid if not any(e.startswith(jp) for jp in JUNK_PREFIXES)][:6]


def _extract_meta_and_links(html: str, base_url: str, origin: str) -> Dict[str, Any]:
    title_m = re.search(r"<title[^>]*>([\s\S]*?)</title>", html, re.IGNORECASE)
    desc_m = (
        re.search(r'<meta[^>]+name=["\']description["\'][^>]+content=["\']([^"\']+)["\']', html, re.IGNORECASE)
        or re.search(r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+name=["\']description["\']', html, re.IGNORECASE)
        or re.search(r'<meta[^>]+property=["\']og:description["\'][^>]+content=["\']([^"\']+)["\']', html, re.IGNORECASE)
    )
    title = re.sub(r"\s+", " ", title_m.group(1)).strip()[:120] if title_m else ""
    desc = re.sub(r"\s+", " ", desc_m.group(1)).strip()[:220] if desc_m else ""

    ig = ""
    for handle in IG_REGEX.findall(html):
        if handle.lower() not in ("p", "reel", "reels", "explore", "accounts", "share", "tv", "stories"):
            ig = f"https://www.instagram.com/{handle}/"
            break

    wa = ""
    wa_m = WA_REGEX.search(html)
    if wa_m:
        wa = f"+{wa_m.group(1)}"

    links: List[str] = []
    pat = re.compile(r"(contact|kontakt|contacto|contatti|mentions|legal|impressum|cgv|about|a-propos|qui-sommes|wholesale|trade|b2b|professionnel|klantenservice|aviso)", re.IGNORECASE)
    ignore_pat = re.compile(r"(/product|/produit|/collection|/categorie|/category|/cart|/panier|/blog|/article|\.(jpg|png|pdf|css|js))", re.IGNORECASE)
    for m in re.finditer(r'href=["\']([^"\']+)["\']', html, re.IGNORECASE):
        href = m.group(1)
        if not href or href.startswith(("mailto:", "tel:", "#", "javascript:")):
            continue
        if ignore_pat.search(href):
            continue
        if not pat.search(href):
            continue
        resolved = urljoin(base_url, href)
        if resolved.startswith(origin) and resolved not in links:
            links.append(resolved)

    def _link_rank(u: str) -> int:
        lu = u.lower()
        if any(k in lu for k in ("contact", "kontakt", "contacto", "contatti")):
            return 1
        if any(k in lu for k in ("mentions", "impressum", "aviso", "cgv", "legal")):
            return 2
        if any(k in lu for k in ("wholesale", "b2b", "professionnel", "trade")):
            return 3
        return 4

    links.sort(key=_link_rank)

    low_txt = f"{title} {desc} {html[:45000]}".lower()
    craft_rules = [
        ("Lighting & Pendants", ["luminaire", "suspension", "lamp", "lanterne", "applique", "lighting", "pendant", "lampe", "lámpara"]),
        ("Rugs & Textiles", ["tapis", "berber", "kilim", "beni ourain", "rug", "carpet", "teppich", "alfombra", "coussin", "plaid"]),
        ("Ceramics & Pottery", ["céramique", "poterie", "tamegroute", "zellige", "beldi", "ceramic", "pottery", "keramik", "cerámica"]),
        ("Baskets & Straw Bags", ["panier", "vannerie", "cabas", "osier", "raphia", "doum", "basket", "rattan", "wicker", "rotin"]),
        ("Wooden Tableware & Trays", ["plateau", "bois", "vaisselle", "art de la table", "tableware", "wooden tray", "olive wood"]),
        ("Mirrors & Wall Decor", ["miroir", "mirror", "spiegel", "espejo", "décoration murale", "wall decor"]),
        ("Furniture & Tables", ["mobilier", "meuble", "table basse", "banc", "tabouret", "furniture", "möbel", "muebles"]),
    ]
    detected = [name for name, kws in craft_rules if any(k in low_txt for k in kws)]
    return {"title": title, "description": desc, "instagram": ig, "whatsapp": wa, "links": links, "detected_crafts": detected}


@app.post("/api/enrich/website")
async def enrich_website(req: WebsiteEnrichRequest):
    website = req.website.strip()
    if not website:
        raise HTTPException(status_code=400, detail="Website URL is required.")
    if not re.match(r"^https?://", website, re.IGNORECASE):
        website = f"https://{website}"
    parsed = urlparse(website)
    if not parsed.netloc:
        raise HTTPException(status_code=400, detail="Invalid website URL.")
    origin = f"{parsed.scheme}://{parsed.netloc}"
    host = parsed.hostname or ""

    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml",
        "Accept-Language": "fr-FR,fr;q=0.9,en;q=0.8,de;q=0.7,es;q=0.6",
    }

    async def _fetch(client: httpx.AsyncClient, url: str) -> str:
        try:
            r = await client.get(url, headers=headers, follow_redirects=True)
            if r.status_code < 400:
                return r.text[:320000]
        except Exception:
            pass
        return ""

    emails_raw: List[str] = []
    instagram = ""
    whatsapp = ""
    site_title = ""
    site_desc = ""
    detected_crafts: List[str] = []
    candidate_links: List[str] = []
    pages_scanned = 0

    async with httpx.AsyncClient(timeout=6.0) as client:
        home_html = await _fetch(client, website)
        if home_html:
            pages_scanned += 1
            info = _extract_meta_and_links(home_html, website, origin)
            site_title = info["title"]
            site_desc = info["description"]
            instagram = info["instagram"]
            whatsapp = info["whatsapp"]
            detected_crafts = info["detected_crafts"]
            candidate_links = info["links"]
            emails_raw.extend(_extract_emails_v2(home_html))

        fallbacks = [
            f"{origin}/contact", f"{origin}/pages/contact", f"{origin}/contact-us",
            f"{origin}/mentions-legales", f"{origin}/impressum", f"{origin}/contacto",
            f"{origin}/contatti", f"{origin}/cgv",
        ]
        for fb in fallbacks:
            if fb not in candidate_links:
                candidate_links.append(fb)
        candidate_links = candidate_links[:6]

        contact_url = next((u for u in candidate_links if re.search(r"(contact|kontakt|contacto|contatti)", u, re.IGNORECASE)), candidate_links[0] if candidate_links else website)

        if not _clean_emails(emails_raw, host) or not instagram:
            import asyncio
            pages = await asyncio.gather(*[_fetch(client, u) for u in candidate_links])
            for cand, html in zip(candidate_links, pages):
                if not html:
                    continue
                pages_scanned += 1
                emails_raw.extend(_extract_emails_v2(html))
                sub = _extract_meta_and_links(html, cand, origin)
                if not instagram and sub["instagram"]:
                    instagram = sub["instagram"]
                if not whatsapp and sub["whatsapp"]:
                    whatsapp = sub["whatsapp"]
                if not detected_crafts and sub["detected_crafts"]:
                    detected_crafts = sub["detected_crafts"]

    emails = _clean_emails(emails_raw, host)
    top_email = emails[0] if emails else ""
    host_root = re.sub(r"^www\.", "", host, flags=re.IGNORECASE).lower()
    confidence = "none" if not top_email else ("verified_domain" if (top_email.endswith(f"@{host_root}") or f"@{host_root.split('.')[0]}." in top_email) else "verified_public")

    return {
        "website": website,
        "email": top_email,
        "all_emails": emails,
        "email_confidence": confidence,
        "instagram": instagram,
        "whatsapp": whatsapp,
        "contact_url": contact_url,
        "site_title": site_title,
        "site_description": site_desc,
        "detected_crafts": detected_crafts,
        "pages_scanned": pages_scanned,
    }


# ---------------------------------------------------------------------------
# Atlas Copilot AI Manager — Natural Language Q&A + Dashboard Orchestrator
# ---------------------------------------------------------------------------

COPILOT_CITIES = [
    ("paris", "Paris", "France"), ("marseille", "Marseille", "France"), ("lyon", "Lyon", "France"),
    ("bordeaux", "Bordeaux", "France"), ("london", "London", "United Kingdom"), ("amsterdam", "Amsterdam", "Netherlands"),
    ("antwerp", "Antwerp", "Belgium"), ("brussels", "Brussels", "Belgium"), ("berlin", "Berlin", "Germany"),
    ("munich", "Munich", "Germany"), ("barcelona", "Barcelona", "Spain"), ("madrid", "Madrid", "Spain"),
    ("rome", "Rome", "Italy"), ("milan", "Milan", "Italy"), ("copenhagen", "Copenhagen", "Denmark"),
    ("stockholm", "Stockholm", "Sweden"), ("zurich", "Zurich", "Switzerland"), ("lisbon", "Lisbon", "Portugal"),
]

COPILOT_COUNTRIES = [
    "France", "United Kingdom", "Netherlands", "Belgium", "Germany",
    "Spain", "Italy", "Denmark", "Sweden", "Switzerland", "Portugal",
]

COPILOT_CATS = [
    ("Wooden Tableware & Trays", ["wood", "tray", "platter", "bois", "plateau", "tableware", "zellige"]),
    ("Furniture & Tables", ["furniture", "table", "bench", "stool", "banc", "tabouret", "mobilier"]),
    ("Lighting & Pendants", ["lamp", "light", "pendant", "suspension", "luminaire", "sconce", "lantern"]),
    ("Baskets & Straw Bags", ["basket", "bag", "tote", "straw", "cabas", "panier", "vannerie", "couffin"]),
    ("Mirrors & Wall Decor", ["mirror", "miroir", "wall", "mural", "raffia", "sunburst"]),
    ("Ceramics & Pottery", ["ceramic", "pottery", "glass", "beldi", "céramique", "tamegroute"]),
    ("Rugs & Textiles", ["rug", "carpet", "kilim", "berber", "tapis", "plaid", "throw", "textile"]),
    ("Home Decor & Objects", ["brass", "decor", "object", "laiton", "box"]),
]


@app.post("/api/copilot/chat")
def copilot_chat(req: CopilotChatRequest):
    low = req.message.strip().lower()
    ctx = req.context or {}
    total_prospects = ctx.get("totalProspects", 59)
    untouched = ctx.get("untouchedCount", 59)
    missing_emails = ctx.get("missingEmailCount", 40)
    cat_count = ctx.get("catalogueCount", len(load_catalogue()))
    actions: List[Dict[str, Any]] = []

    matched_city = next((c for c in COPILOT_CITIES if c[0] in low), None)
    matched_country = next((c for c in COPILOT_COUNTRIES if c.lower() in low), "")
    if not matched_country:
        if "uk" in low or "britain" in low:
            matched_country = "United Kingdom"
        elif matched_city:
            matched_country = matched_city[2]
    matched_cat = next((name for name, kws in COPILOT_CATS if any(k in low for k in kws)), None)

    if any(k in low for k in ["light mode", "clair", "white theme"]):
        actions.append({"type": "set_theme", "value": "light", "label": "Switch to Light Mode"})
        return {"reply": "Done! Switched Atlas Craft Pulse to **Light Mode (Clair)**.", "actions": actions}
    if any(k in low for k in ["dark mode", "sombre"]):
        actions.append({"type": "set_theme", "value": "dark", "label": "Switch to Dark Mode"})
        return {"reply": "Done! Switched Atlas Craft Pulse back to **Dark Mode**.", "actions": actions}

    if any(k in low for k in ["scan", "hunt", "chasser", "find boutique", "find shop", "find wholesaler"]) and "email" not in low:
        city_name = "All EU Cities" if ("all cit" in low or "all eu" in low) else (matched_city[1] if matched_city else "Paris")
        niche_id = "concept"
        if "wholesaler" in low or "grossiste" in low:
            niche_id = "wholesale"
        elif "moroccan" in low or "maroc" in low:
            niche_id = "moroccan"
        elif "rug" in low or "tapis" in low:
            niche_id = "rugs"
        elif "ceramic" in low or "céramique" in low:
            niche_id = "ceramics"
        elif "all niche" in low:
            niche_id = "all"
        actions.append({"type": "run_scan", "city": city_name, "nicheId": niche_id, "label": f"Live Scan: {city_name} ({niche_id})"})
        return {
            "reply": f"Launching **Live Places Scanner** for **{city_name}** ({niche_id} niche). Results stay pinned in your queue until you save them to CRM!",
            "actions": actions,
        }

    if any(k in low for k in ["pitch swarm", "launch swarm", "start pitching", "swarm pitch"]):
        actions.append({"type": "launch_pitch_swarm", "country": matched_country or "All", "label": f"Launch Pitch Swarm ({matched_country or 'All EU'})"})
        return {
            "reply": f"Opening **10X Pitch Swarm** for **{matched_country or 'All European'}** prospects! Each lead auto-hunts its public email & Instagram and gives you 1-click Gmail / WhatsApp / IG DM.",
            "actions": actions,
        }

    if "email" in low and any(k in low for k in ["find", "enrich", "missing", "swarm"]):
        actions.append({"type": "navigate", "tab": "prospects", "country": matched_country or "All", "label": "Open EU Prospects CRM"})
        return {
            "reply": f"You currently have **{missing_emails}** prospects without an email yet. I've opened **EU Prospects** — click **⚡ Swarm Find Emails** at the top right to crawl their sites automatically!",
            "actions": actions,
        }

    if any(k in low for k in ["invoice", "facture", "devis", "proforma", "billing", "rib", "swift", "tva"]):
        actions.append({"type": "navigate", "tab": "billing", "label": "Open Billing & Factures"})
        return {
            "reply": "Opened **Billing & Factures**! Your Auto-Entrepreneur Hassan Tiguidda profile (**ICE 1161674000043**, **0% TVA Art 91-II-1° CGI**) is pre-loaded. Click **+ New Quote / Invoice** to pick crafts from your catalogue and print a legal PDF.",
            "actions": actions,
        }

    if any(k in low for k in ["edit catalogue", "add article", "remove article", "delete article", "upload photo"]):
        actions.append({"type": "navigate", "tab": "manage_catalogue", "label": "Open Edit Catalogue (+/-)"})
        return {
            "reply": "Opened **Edit Catalogue (`+/-`)** where you can upload new photos, update prices/categories, remove articles, and click **Publish Live to Website**.",
            "actions": actions,
        }

    if matched_cat or any(k in low for k in ["catalogue", "starter pack", "bundle", "curate", "lookbook", "pieces"]):
        target_cat = matched_cat or "All"
        auto_sel = 6 if any(k in low for k in ["pack", "bundle", "curate"]) else 0
        actions.append({"type": "open_catalogue", "category": target_cat, "autoSelectCount": auto_sel, "label": f"Open Catalogue: {target_cat}"})
        extra = " I also pre-selected 6 top pieces into your **PDF Lookbook**!" if auto_sel else ""
        return {"reply": f"Opened **Craft Catalogue** filtered to **{target_cat}** ({cat_count} total handcrafted pieces).{extra}", "actions": actions}

    if any(k in low for k in ["ship", "dhl", "fedex", "pallet", "customs", "hs code", "douane", "livraison", "eur.1"]):
        actions.append({"type": "navigate", "tab": "guide", "label": "Open Export Guide"})
        return {
            "reply": (
                "**Marrakech → Europe Export Cheat Sheet:**\n"
                "• **Production Lead Time:** Handcrafted to order by partner artisans (typically 2–3+ weeks depending on pieces & volume).\n"
                "• **Medium Air Shipments (1–30 kg):** DHL Express / FedEx Priority (quoted per order).\n"
                "• **30 kg – Pallet (Wholesale Bulk):** Road groupage via Tangier Med → EU (transit & freight quoted per order).\n"
                "• **Key HS Codes:** Wooden trays `4419.90` · Doum baskets `4602.19` · Lamps `9405.19` · Ceramics `6912.00` · Rugs `5701.10`.\n"
                "• **Duty-Free EU:** Orders > €6,000 qualify for 0% duty with an **EUR.1 Certificate**."
            ),
            "actions": actions,
        }

    if matched_country or any(k in low for k in ["wholesaler", "prospect", "crm", "client"]):
        actions.append({"type": "navigate", "tab": "prospects", "country": matched_country or "All", "label": f"View Prospects ({matched_country or 'All EU'})"})
        return {"reply": f"Switched to **EU Prospects CRM**{f' filtered to **{matched_country}**' if matched_country else ''}. Click **⚡ Swarm Find Emails** or **⚡ Pitch Swarm** to take action!", "actions": actions}

    if any(k in low for k in ["public", "website", "guest"]):
        actions.append({"type": "open_url", "url": "https://marrakech-collective-catalogue.vercel.app", "label": "Open Public Catalogue Website ↗"})
        return {"reply": "Your public B2B reference catalogue is live at **https://marrakech-collective-catalogue.vercel.app** (EN/FR/DE/ES, 165 reference pieces, interactive Made-to-Order Quote Bag linked to your WhatsApp & Gmail).", "actions": actions}

    actions.extend([
        {"type": "navigate", "tab": "prospects", "country": "France", "label": "1. Review France Leads"},
        {"type": "launch_pitch_swarm", "country": "France", "label": "2. Launch Pitch Swarm"},
        {"type": "run_scan", "city": "Lyon", "nicheId": "concept", "label": "3. Scan Lyon Boutiques"},
    ])
    return {
        "reply": (
            f"**Atlas Copilot Daily Action Plan ({total_prospects} EU Prospects · {cat_count} Craft Cards):**\n\n"
            f"1. **Quick Wins ({untouched} fresh leads):** Run **⚡ Swarm Find Emails** in EU Prospects, then fire off 10 pitches with **⚡ Pitch Swarm**.\n"
            f"2. **Expand Pipeline:** Scan a fresh European city today (*Lyon*, *Amsterdam*, *Copenhagen*) in **Live Places Scanner**.\n"
            f"3. **Close Fast:** Paste buyer replies in **AI Team → Hermes IA** or generate a EUR **Facture Proforma** in **Billing / Factures**.\n\n"
            f"Tell me what to run anytime (e.g. *\"Scan Berlin ceramics\"*, *\"Show lighting pieces\"*, *\"Launch pitch swarm France\"*)."
        ),
        "actions": actions,
    }


# ---------------------------------------------------------------------------
# Public Catalogue Visitor Intelligence (Reads shared Vercel Blob store)
# ---------------------------------------------------------------------------

@app.get("/api/visitors")
async def get_catalogue_visitors():
    token = load_env_file().get("BLOB_READ_WRITE_TOKEN", "").strip()
    if not token:
        return {
            "configured": False,
            "summary": {"total_events": 0, "unique_visitors": 0, "named_boutiques": 0, "hot_intent_clicks": 0, "by_country": [], "hot_leads": []},
            "events": [],
        }

    events: List[Dict[str, Any]] = []
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            lr = await client.get(
                "https://blob.vercel-storage.com?prefix=visitors.json&limit=5",
                headers={"Authorization": f"Bearer {token}", "x-api-version": "7"},
            )
            if lr.status_code == 200:
                blobs = lr.json().get("blobs", [])
                match = next((b for b in blobs if b.get("pathname") == "visitors.json"), blobs[0] if blobs else None)
                if match and match.get("url"):
                    dr = await client.get(match["url"], headers={"Authorization": f"Bearer {token}"})
                    if dr.status_code == 200:
                        data = dr.json()
                        if isinstance(data, list):
                            events = data
    except Exception:
        pass

    unique_ids = set()
    by_country: Dict[str, int] = {}
    named_map: Dict[str, Dict[str, Any]] = {}
    hot_intent = 0

    for ev in events:
        uid = ev.get("visitor_id") or ev.get("visitor_ref") or f"{ev.get('city','')}-{ev.get('country','')}-{ev.get('device','')}"
        unique_ids.add(uid)
        ctry = ev.get("country") or "Unknown"
        by_country[ctry] = by_country.get(ctry, 0) + 1
        is_hot = ev.get("event") in ("add_to_quote", "whatsapp_click", "email_click")
        if is_hot:
            hot_intent += 1

        vref = ev.get("visitor_ref") or ""
        label = vref or (f"Guest ({ev.get('city')}, {ev.get('country')})" if ev.get("city") else f"Guest ({ctry})")
        if label not in named_map:
            named_map[label] = {
                "name": label,
                "is_named_boutique": bool(vref),
                "city": ev.get("city", ""),
                "country": ev.get("country", ""),
                "device": ev.get("device", ""),
                "visits": 0,
                "hot_actions": 0,
                "last_seen": ev.get("timestamp", ""),
                "items_viewed": [],
            }
        named_map[label]["visits"] += 1
        if is_hot:
            named_map[label]["hot_actions"] += 1
        det = ev.get("detail") or ""
        if det and det not in named_map[label]["items_viewed"] and len(named_map[label]["items_viewed"]) < 5:
            named_map[label]["items_viewed"].append(det)

    hot_leads = sorted(named_map.values(), key=lambda x: -(x["hot_actions"] * 5 + x["visits"]))[:15]
    quote_requests = [
        ev for ev in events
        if ev.get("event") in ("quote_submit", "whatsapp_click", "email_click")
        and isinstance(ev.get("items"), list) and len(ev.get("items", [])) > 0
    ][:30]
    return {
        "configured": True,
        "summary": {
            "total_events": len(events),
            "unique_visitors": len(unique_ids),
            "named_boutiques": sum(1 for x in named_map.values() if x["is_named_boutique"]),
            "hot_intent_clicks": hot_intent,
            "quote_requests_count": len(quote_requests),
            "by_country": [{"name": k, "count": v} for k, v in sorted(by_country.items(), key=lambda x: -x[1])],
            "hot_leads": hot_leads,
        },
        "quote_requests": quote_requests,
        "events": events,
    }


# ---------------------------------------------------------------------------
# Cloud State Sync (Laptop <-> Phone CRM, Pitched Log & Invoices via Vercel Blob)
# ---------------------------------------------------------------------------

BLOB_STATE_PATH = "dashboard_state.json"


async def _read_cloud_state(token: str) -> Optional[Dict[str, Any]]:
    async with httpx.AsyncClient(timeout=12.0) as client:
        lr = await client.get(
            f"https://blob.vercel-storage.com?prefix={BLOB_STATE_PATH}&limit=5",
            headers={"Authorization": f"Bearer {token}", "x-api-version": "13"},
        )
        if lr.status_code != 200:
            return None
        blobs = lr.json().get("blobs", [])
        match = next((b for b in blobs if b.get("pathname") == BLOB_STATE_PATH), blobs[0] if blobs else None)
        if not match or not match.get("url"):
            return None
        dr = await client.get(match["url"], headers={"Authorization": f"Bearer {token}"})
        if dr.status_code != 200:
            return None
        return dr.json()


@app.get("/api/sync")
async def get_cloud_sync_state():
    token = load_env_file().get("BLOB_READ_WRITE_TOKEN", "").strip()
    if not token:
        return {"configured": False, "state": None}
    try:
        state = await _read_cloud_state(token)
        return {"configured": True, "state": state}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Sync read failed: {exc}")


@app.post("/api/sync")
async def save_cloud_sync_state(payload: Dict[str, Any]):
    token = load_env_file().get("BLOB_READ_WRITE_TOKEN", "").strip()
    if not token:
        return {"configured": False, "synced": False}
    try:
        existing = (await _read_cloud_state(token)) or {}
        merged_pitched = {**(existing.get("pitchedMap") or {}), **(payload.get("pitchedMap") or {})}
        for rk in payload.get("removedPitchedKeys") or []:
            merged_pitched.pop(rk, None)

        next_state = {
            "prospects": payload["prospects"] if isinstance(payload.get("prospects"), list) else existing.get("prospects", []),
            "pitchedMap": merged_pitched,
            "invoices": payload["invoices"] if isinstance(payload.get("invoices"), list) else existing.get("invoices", []),
            "scannerState": payload["scannerState"] if "scannerState" in payload else existing.get("scannerState"),
            "swarmMission": payload["swarmMission"] if "swarmMission" in payload else existing.get("swarmMission"),
            "swarmHistory": payload["swarmHistory"][:8] if isinstance(payload.get("swarmHistory"), list) else existing.get("swarmHistory", []),
            "updatedAt": datetime.utcnow().isoformat() + "Z",
        }
        async with httpx.AsyncClient(timeout=15.0) as client:
            pr = await client.put(
                f"https://blob.vercel-storage.com/?pathname={BLOB_STATE_PATH}",
                headers={
                    "Authorization": f"Bearer {token}",
                    "x-api-version": "13",
                    "x-content-type": "application/json",
                    "x-add-random-suffix": "0",
                    "x-allow-overwrite": "1",
                    "x-vercel-blob-access": "private",
                    "Content-Type": "application/json",
                },
                content=json.dumps(next_state, ensure_ascii=False),
            )
            if pr.status_code >= 400:
                raise HTTPException(status_code=500, detail=f"Blob PUT error ({pr.status_code}): {pr.text[:160]}")
        return {"configured": True, "synced": True, "updatedAt": next_state["updatedAt"]}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Sync save failed: {exc}")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=8095)
