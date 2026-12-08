"""
Server-side distance/duration/route calculation, used for fare estimation
(never trust a client-submitted distance) and for drawing the route line on
the passenger's map.

Using OSRM's public demo routing server for now — no API key or billing
needed. NOTE: router.project-osrm.org is a demo/testing service, not
licensed for production/commercial traffic — swap to a self-hosted OSRM
instance, a paid OSM-based provider, or Google's Distance Matrix API
(see git history of this file for that version) before going live.
"""
import httpx

from app.schemas.bookings import LatLng

OSRM_URL = "https://router.project-osrm.org/route/v1/driving"


async def get_route(origin: LatLng, destination: LatLng) -> dict:
    """Returns distance_km, duration_minutes, and the route geometry as a
    list of [lat, lng] points (for drawing the polyline on the map)."""
    # OSRM wants "lon,lat" order (not lat,lon).
    coords = f"{origin.lng},{origin.lat};{destination.lng},{destination.lat}"
    params = {"overview": "full", "geometries": "geojson"}

    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.get(f"{OSRM_URL}/{coords}", params=params)
        resp.raise_for_status()
        data = resp.json()

    if data.get("code") != "Ok" or not data.get("routes"):
        raise ValueError(f"Could not compute route: {data.get('code', 'unknown error')}")

    route = data["routes"][0]
    # GeoJSON coordinates are [lng, lat] — flip to [lat, lng] for the client.
    geometry = [[lat, lng] for lng, lat in route["geometry"]["coordinates"]]
    return {
        "distance_km": route["distance"] / 1000,
        "duration_minutes": route["duration"] / 60,
        "geometry": geometry,
    }


async def get_distance_and_duration(origin: LatLng, destination: LatLng) -> tuple[float, float]:
    """Kept for callers that only need the numbers, not the route line."""
    route = await get_route(origin, destination)
    return route["distance_km"], route["duration_minutes"]
