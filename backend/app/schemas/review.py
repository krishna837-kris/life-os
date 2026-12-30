from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

ReviewPeriodType = Literal["weekly", "monthly"]
ReviewStatus = Literal["draft", "completed"]


class ReviewSnapshot(BaseModel):
    """Cross-module roll-up metrics for a weekly or monthly review window."""

    period_start: date
    period_end: date
    days_in_period: int
    # Daily check-ins
    checkins_completed: int
    priorities_completed: int
    avg_checkin_energy: float | None
    # Tasks
    tasks_completed: int
    tasks_created: int
    tasks_open_due: int
    # Habits
    active_habits_count: int
    habit_checkins_total: int
    habit_completion_rate: int
    # Goals & milestones
    goals_active: int
    goals_completed: int
    milestones_completed: int
    avg_goal_progress_pct: int
    # Journal & notes
    journal_entries_count: int
    journal_words_total: int
    top_journal_tags: list[str]
    # Health & fitness
    workouts_count: int
    workout_minutes_total: int
    avg_sleep_hours: float | None
    avg_steps: int | None
    avg_health_energy: float | None


class ReviewGenerateRequest(BaseModel):
    """Create or open a review draft for the week or month containing reference_date."""

    period_type: ReviewPeriodType = "weekly"
    reference_date: date | None = None


class ReviewUpdate(BaseModel):
    """Partial update payload for a weekly or monthly review."""

    title: str | None = Field(default=None, min_length=1, max_length=160)
    status: ReviewStatus | None = None
    overall_rating: int | None = Field(default=None, ge=1, le=5)
    highlights: str | None = Field(default=None, max_length=8000)
    challenges: str | None = Field(default=None, max_length=8000)
    lessons_learned: str | None = Field(default=None, max_length=8000)
    next_focus: str | None = Field(default=None, max_length=8000)
    refresh_snapshot: bool = False

    @field_validator("title")
    @classmethod
    def strip_title(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Review title cannot be blank")
        return cleaned


class ReviewRead(BaseModel):
    """Serialized review record with its roll-up metrics snapshot."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    period_type: str
    period_start: date
    period_end: date
    title: str
    status: str
    overall_rating: int | None
    highlights: str
    challenges: str
    lessons_learned: str
    next_focus: str
    snapshot: ReviewSnapshot
    created_at: datetime
    updated_at: datetime
