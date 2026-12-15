from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

ProjectColor = Literal["indigo", "emerald", "amber", "rose", "slate"]


class ProjectCreate(BaseModel):
    """Payload to create a new LifeOS project."""

    name: str = Field(..., min_length=1, max_length=100)
    description: str | None = Field(default=None, max_length=300)
    color: ProjectColor = "indigo"

    @field_validator("name")
    @classmethod
    def strip_non_empty_name(cls, value: str) -> str:
        """Trim surrounding whitespace and reject blank project names."""
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Project name cannot be empty")
        return cleaned


class ProjectUpdate(BaseModel):
    """Partial update payload for an existing project."""

    name: str | None = Field(default=None, min_length=1, max_length=100)
    description: str | None = Field(default=None, max_length=300)
    color: ProjectColor | None = None
    is_archived: bool | None = None

    @field_validator("name")
    @classmethod
    def strip_optional_name(cls, value: str | None) -> str | None:
        """Trim surrounding whitespace when name is provided."""
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Project name cannot be empty")
        return cleaned


class ProjectRead(BaseModel):
    """Serialized project metadata with live task counts."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: str | None = None
    color: ProjectColor
    is_archived: bool
    open_tasks: int = 0
    completed_tasks: int = 0
    created_at: datetime
    updated_at: datetime
