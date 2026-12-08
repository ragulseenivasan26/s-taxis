from pydantic import BaseModel, Field


class RatingCreate(BaseModel):
    booking_id: str
    rating: int = Field(..., ge=1, le=5)
    tags: list[str] = []
    comment: str | None = Field(default=None, max_length=500)


class RatingOut(BaseModel):
    id: str
    booking_id: str
    passenger_id: str
    driver_id: str
    rating: int
    tags: list[str] = []
    comment: str | None = None
    passenger_name: str | None = None
    created_at: str


class DriverRatingSummary(BaseModel):
    driver_id: str
    avg_rating: float
    total_ratings: int
    breakdown: dict[int, int]
    recent_reviews: list[RatingOut]
