from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

WorkoutType = Literal["strength", "cardio", "mobility", "sport", "walk", "other"]
WorkoutIntensity = Literal["low", "moderate", "high"]


class WorkoutCreate(BaseModel):
    """Payload to log a new workout session."""

    workout_date: date
    title: str = Field(..., min_length=1, max_length=160)
    workout_type: WorkoutType = "strength"
    duration_minutes: int = Field(..., ge=1, le=720)
    intensity: WorkoutIntensity = "moderate"
    calories_burned: int | None = Field(default=None, ge=0, le=10000)
    notes: str | None = Field(default=None, max_length=2000)

    @field_validator("title")
    @classmethod
    def strip_title(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Workout title cannot be blank")
        return cleaned


class WorkoutUpdate(BaseModel):
    """Partial update payload for a logged workout."""

    workout_date: date | None = None
    title: str | None = Field(default=None, min_length=1, max_length=160)
    workout_type: WorkoutType | None = None
    duration_minutes: int | None = Field(default=None, ge=1, le=720)
    intensity: WorkoutIntensity | None = None
    calories_burned: int | None = Field(default=None, ge=0, le=10000)
    notes: str | None = Field(default=None, max_length=2000)

    @field_validator("title")
    @classmethod
    def strip_title(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Workout title cannot be blank")
        return cleaned


class WorkoutRead(BaseModel):
    """Serialized workout session returned by the API."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    workout_date: date
    title: str
    workout_type: str
    duration_minutes: int
    intensity: str
    calories_burned: int | None
    notes: str | None
    created_at: datetime
    updated_at: datetime


class HealthLogUpsert(BaseModel):
    """Payload to create or update a daily sleep and wellness log."""

    sleep_hours: float | None = Field(default=None, ge=0, le=24)
    sleep_quality: int | None = Field(default=None, ge=1, le=5)
    steps: int | None = Field(default=None, ge=0, le=200000)
    water_ml: int | None = Field(default=None, ge=0, le=20000)
    weight_kg: float | None = Field(default=None, ge=10, le=500)
    resting_hr: int | None = Field(default=None, ge=25, le=240)
    energy_rating: int | None = Field(default=None, ge=1, le=5)
    notes: str | None = Field(default=None, max_length=2000)


class HealthLogRead(BaseModel):
    """Serialized daily sleep and wellness log."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    log_date: date
    sleep_hours: float | None
    sleep_quality: int | None
    steps: int | None
    water_ml: int | None
    weight_kg: float | None
    resting_hr: int | None
    energy_rating: int | None
    notes: str | None
    created_at: datetime
    updated_at: datetime


class HealthSummary(BaseModel):
    """Rolling Health & Fitness summary metrics."""

    reference_date: date
    workouts_this_week: int
    workout_minutes_this_week: int
    workouts_last_30_days: int
    avg_sleep_hours_7d: float | None
    avg_steps_7d: int | None
    avg_energy_7d: float | None
    latest_weight_kg: float | None
    latest_resting_hr: int | None
    today_log_exists: bool
