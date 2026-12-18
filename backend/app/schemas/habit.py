from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

HabitCadence = Literal["daily", "weekly"]
HabitColor = Literal["indigo", "emerald", "amber", "rose", "slate"]


class HabitGoalRef(BaseModel):
    """Lightweight goal summary embedded in habit responses."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    color: str


class HabitCreate(BaseModel):
    """Payload to create a new recurring habit."""

    name: str = Field(..., min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=300)
    cadence: HabitCadence = "daily"
    target_per_week: int = Field(default=7, ge=1, le=7)
    color: HabitColor = "emerald"
    goal_id: int | None = None

    @field_validator("name")
    @classmethod
    def strip_non_empty_name(cls, value: str) -> str:
        """Trim surrounding whitespace and reject blank habit names."""
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Habit name cannot be empty")
        return cleaned


class HabitUpdate(BaseModel):
    """Partial update payload for an existing habit."""

    name: str | None = Field(default=None, min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=300)
    cadence: HabitCadence | None = None
    target_per_week: int | None = Field(default=None, ge=1, le=7)
    color: HabitColor | None = None
    goal_id: int | None = None
    is_archived: bool | None = None

    @field_validator("name")
    @classmethod
    def strip_optional_name(cls, value: str | None) -> str | None:
        """Trim surrounding whitespace when name is provided."""
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Habit name cannot be empty")
        return cleaned


class HabitLogToggle(BaseModel):
    """Payload to toggle or explicitly set a habit completion on a date."""

    log_date: date | None = None
    completed: bool | None = None
    note: str | None = Field(default=None, max_length=240)


class HabitDayEntry(BaseModel):
    """Single calendar day status in a habit's recent consistency history."""

    log_date: date
    completed: bool


class HabitRead(BaseModel):
    """Serialized habit with streak metrics and recent consistency history."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: str | None = None
    cadence: HabitCadence
    target_per_week: int
    color: HabitColor
    goal_id: int | None = None
    goal: HabitGoalRef | None = None
    is_archived: bool
    completed_today: bool
    current_streak: int
    best_streak: int
    completions_last_30_days: int
    weekly_completions: int
    recent_days: list[HabitDayEntry]
    created_at: datetime
    updated_at: datetime
