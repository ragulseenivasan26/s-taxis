from fastapi import APIRouter, Depends, HTTPException, Query

from app.core.firebase_auth import get_current_user
from app.services import geocode_service

router = APIRouter(prefix="/geocode", tags=["geocode"])


@router.get("/search")
async def search_address(
    q: str = Query(..., min_length=2),
    user: dict = Depends(get_current_user),
):
    """Address typeahead for the 'Where from? / Where to?' fields."""
    try:
        return await geocode_service.search(q)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@router.get("/reverse")
async def reverse_geocode(
    lat: float,
    lng: float,
    user: dict = Depends(get_current_user),
):
    """Turns a tapped map point into a human-readable address string."""
    try:
        address = await geocode_service.reverse(lat, lng)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    return {"address": address}
