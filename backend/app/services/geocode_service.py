"""
Address search (typeahead) and reverse-geocoding, proxied through the
backend to OSM's free Nominatim service.

Proxying (rather than calling Nominatim straight from the Flutter app)
exists for two reasons:
1. Nominatim's usage policy requires a custom User-Agent identifying the
   application — easy to set once here, awkward to guarantee from a mobile
   client.
2. It lets us rate-limit / cache later without an app update.

NOTE: nominatim.openstreetmap.org is a shared public demo instance — same
production caveat as the OSRM routing service in maps_service.py.
"""
import httpx

from app.core.config import get_settings

NOMINATIM_URL = "https://nominatim.openstreetmap.org"


async def search(query: str, limit: int = 5) -> list[dict]:
    settings = get_settings()
    params = {
        "q": query,
        "format": "jsonv2",
        "limit": str(limit),
        # Bias results toward Tamil Nadu / Kovilpatti without hard-excluding
        # everything else.
        "countrycodes": "in",
    }
    headers = {"User-Agent": settings.nominatim_user_agent}

    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.get(f"{NOMINATIM_URL}/search", params=params, headers=headers)
        resp.raise_for_status()
        results = resp.json()

    return [
        {
            "display_name": r["display_name"],
            "lat": float(r["lat"]),
            "lng": float(r["lon"]),
        }
        for r in results
    ]


async def reverse(lat: float, lng: float) -> str:
    settings = get_settings()
    params = {"lat": str(lat), "lon": str(lng), "format": "jsonv2"}
    headers = {"User-Agent": settings.nominatim_user_agent}

    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.get(f"{NOMINATIM_URL}/reverse", params=params, headers=headers)
        resp.raise_for_status()
        result = resp.json()

    return result.get("display_name", f"{lat:.5f}, {lng:.5f}")
