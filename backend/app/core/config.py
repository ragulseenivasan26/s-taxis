"""
Centralized app configuration, loaded from environment variables (.env).
Nothing here should be hardcoded — all secrets/keys come from the environment
so they never end up committed to Git.
"""
from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    environment: str = "development"
    cors_origins: str = "*"

    # Supabase
    supabase_url: str = ""
    supabase_service_role_key: str = ""
    supabase_anon_key: str = ""

    # Firebase
    firebase_service_account_path: str = "./firebase-service-account.json"

    # Google Maps (server-side calls only — fare calc, distance/route checks)
    google_maps_server_api_key: str = ""

    # Credential Auth (User ID + Password session tokens for Customer & Driver portals)
    auth_token_secret: str = "dev-change-this-staxi-secret-in-env"
    auth_token_expiry_hours: int = 72

    # Payment (UPI VPA + optional webhook secret for bank/aggregator callback)
    business_upi_vpa: str = "staxi.kovilpatti@okaxis"
    payment_webhook_secret: str = ""

    # Email OTP (fallback login alongside Google Sign-In). Uses a plain SMTP
    # account — e.g. a Gmail address with a generated "App Password"
    # (myaccount.google.com/apppasswords), which is free and needs no new
    # third-party signup. Swap for a transactional email service later if
    # volume grows.
    smtp_host: str = "smtp.gmail.com"
    smtp_port: int = 587
    smtp_username: str = ""
    smtp_password: str = ""
    smtp_from_email: str = ""
    email_otp_expiry_minutes: int = 10

    # Geocoding (address search / reverse-geocode), via OSM's free Nominatim
    # service — same no-billing choice as the OSRM routing in maps_service.py.
    # NOTE: nominatim.openstreetmap.org is a shared public demo instance with
    # a strict usage policy (max ~1 request/second, custom User-Agent
    # required) — not for production/commercial traffic. Swap to a
    # self-hosted Nominatim, or a paid geocoder, before going live.
    #
    # IMPORTANT: set NOMINATIM_USER_AGENT in your .env to something that
    # actually identifies this app + a real contact email, e.g.
    #   NOMINATIM_USER_AGENT=s-taxi-kovilpatti/0.1 (contact: yourname@gmail.com)
    # The placeholder below has been copied verbatim into many other
    # tutorial projects, and Nominatim's abuse-prevention system has been
    # seen blocking that exact shared string (and similar example.com ones)
    # with 403s — which this backend then surfaces to the app as a 502.
    # If you're seeing repeated 502s from /geocode/search or /geocode/reverse,
    # this is the first thing to change.
    nominatim_user_agent: str = "s-taxi-kovilpatti/0.1 (dev build, contact: s-taxi-kovilpatti@gmail.com)"

    @property
    def cors_origin_list(self) -> list[str]:
        if self.cors_origins == "*":
            return ["*"]
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()