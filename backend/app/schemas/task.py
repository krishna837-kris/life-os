from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.project import ProjectColor

TaskStatus = Literal["todo", "in_progress", "done"]
TaskPriority = Literal["low", "medium", "high", "urgent"]


class TaskProjectRef(BaseModel):
    """Lightweight project summary embedded in task responses."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    color: ProjectColor


class TaskGoalRef(BaseModel):
    """Lightweight goal summary embedded in task responses."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    color: str


class TaskCreate(BaseModel):
    """Payload to create a new task."""

    title: str = Field(..., min_length=1, max_length=240)
    description: str | None = Field(default=None, max_length=4000)
    status: TaskStatus = "todo"
    priority: TaskPriority = "medium"
    due_date: date | None = None
    project_id: int | None = None
    goal_id: int | None = None

    @field_validator("title")
    @classmethod
    def strip_non_empty_title(cls, value: str) -> str:
        """Trim surrounding whitespace and reject blank task titles."""
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Task title cannot be empty")
        return cleaned


class TaskUpdate(BaseModel):
    """Partial update payload for an existing task."""

    title: str | None = Field(default=None, min_length=1, max_length=240)
    description: str | None = Field(default=None, max_length=4000)
    status: TaskStatus | None = None
    priority: TaskPriority | None = None
    due_date: date | None = None
    project_id: int | None = None
    goal_id: int | None = None

    @field_validator("title")
    @classmethod
    def strip_optional_title(cls, value: str | None) -> str | None:
        """Trim surrounding whitespace when title is provided."""
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Task title cannot be empty")
        return cleaned


class TaskRead(BaseModel):
    """Serialized task record."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    description: str | None = None
    status: TaskStatus
    priority: TaskPriority
    due_date: date | None = None
    project_id: int | None = None
    project: TaskProjectRef | None = None
    goal_id: int | None = None
    goal: TaskGoalRef | None = None
    completed_at: datetime | None = None
    created_at: datetime
    updated_at: datetime
