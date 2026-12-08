"""
Single shared Supabase client, built from the service-role key so the backend
can bypass Row Level Security where it legitimately needs to (e.g. driver
assignment) while still respecting it everywhere a user-scoped client is used.
"""
from functools import lru_cache

from supabase import create_client, Client

from app.core.config import get_settings


@lru_cache
def get_supabase() -> Client:
    settings = get_settings()
    if not settings.supabase_url or not settings.supabase_service_role_key:
        raise RuntimeError(
            "Supabase credentials are not set. Fill SUPABASE_URL and "
            "SUPABASE_SERVICE_ROLE_KEY in your .env file."
        )
    return create_client(settings.supabase_url, settings.supabase_service_role_key)
