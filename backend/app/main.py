from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import auth, bookings, driver, geocode, payments, ratings, users, vehicles
from app.core.config import get_settings
from app.core.firebase_auth import init_firebase

settings = get_settings()

app = FastAPI(
    title="S-TAXI API",
    description="Backend for the S-TAXI taxi-booking app (passenger + driver).",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def on_startup() -> None:
    init_firebase()


@app.get("/health")
async def health():
    return {"status": "ok", "environment": settings.environment}


app.include_router(auth.router)
app.include_router(users.router)
app.include_router(vehicles.router)
app.include_router(bookings.router)
app.include_router(driver.router)
app.include_router(ratings.router)
app.include_router(payments.router)
app.include_router(geocode.router)
