from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.habit import HabitCadence, HabitColor
from app.schemas.task import TaskPriority, TaskStatus

GoalStatus = Literal["not_started", "in_progress", "completed", "paused"]
GoalColor = Literal["indigo", "emerald", "amber", "rose", "slate"]


class MilestoneCreate(BaseModel):
    """Payload to add a measurable milestone to a goal."""

    title: str = Field(..., min_length=1, max_length=200)
    due_date: date | None = None
    sort_order: int | None = None

    @field_validator("title")
    @classmethod
    def strip_non_empty_title(cls, value: str) -> str:
        """Trim surrounding whitespace and reject blank milestone titles."""
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Milestone title cannot be empty")
        return cleaned


class MilestoneUpdate(BaseModel):
    """Partial update payload for an existing goal milestone."""

    title: str | None = Field(default=None, min_length=1, max_length=200)
    is_completed: bool | None = None
    due_date: date | None = None
    sort_order: int | None = None

    @field_validator("title")
    @classmethod
    def strip_optional_title(cls, value: str | None) -> str | None:
        """Trim surrounding whitespace when title is provided."""
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Milestone title cannot be empty")
        return cleaned


class MilestoneRead(BaseModel):
    """Serialized milestone belonging to a goal."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    goal_id: int
    title: str
    is_completed: bool
    due_date: date | None = None
    sort_order: int
    completed_at: datetime | None = None
    created_at: datetime
    updated_at: datetime


class GoalTaskSummary(BaseModel):
    """Lightweight task summary for tasks linked to a goal."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    status: TaskStatus
    priority: TaskPriority
    due_date: date | None = None


class GoalHabitSummary(BaseModel):
    """Lightweight habit summary for habits linked to a goal."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    cadence: HabitCadence
    color: HabitColor
    is_archived: bool


class GoalCreate(BaseModel):
    """Payload to create a new time-bound goal."""

    title: str = Field(..., min_length=1, max_length=160)
    description: str | None = Field(default=None, max_length=4000)
    timeframe: str | None = Field(default=None, max_length=64)
    status: GoalStatus = "in_progress"
    progress: int = Field(default=0, ge=0, le=100)
    target_date: date | None = None
    color: GoalColor = "indigo"
    milestones: list[MilestoneCreate] = Field(default_factory=list)

    @field_validator("title")
    @classmethod
    def strip_non_empty_title(cls, value: str) -> str:
        """Trim surrounding whitespace and reject blank goal titles."""
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Goal title cannot be empty")
        return cleaned


class GoalUpdate(BaseModel):
    """Partial update payload for an existing goal."""

    title: str | None = Field(default=None, min_length=1, max_length=160)
    description: str | None = Field(default=None, max_length=4000)
    timeframe: str | None = Field(default=None, max_length=64)
    status: GoalStatus | None = None
    progress: int | None = Field(default=None, ge=0, le=100)
    target_date: date | None = None
    color: GoalColor | None = None
    is_archived: bool | None = None

    @field_validator("title")
    @classmethod
    def strip_optional_title(cls, value: str | None) -> str | None:
        """Trim surrounding whitespace when title is provided."""
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Goal title cannot be empty")
        return cleaned


class GoalRead(BaseModel):
    """Serialized goal with milestones, progress calculation, and linked tasks/habits."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    description: str | None = None
    timeframe: str | None = None
    status: GoalStatus
    progress: int
    progress_pct: int
    has_milestones: bool
    milestones_total: int
    milestones_completed: int
    target_date: date | None = None
    color: GoalColor
    is_archived: bool
    completed_at: datetime | None = None
    milestones: list[MilestoneRead]
    linked_tasks: list[GoalTaskSummary]
    linked_habits: list[GoalHabitSummary]
    open_tasks_count: int
    completed_tasks_count: int
    active_habits_count: int
    created_at: datetime
    updated_at: datetime
