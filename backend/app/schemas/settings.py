from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class WorkspaceSettingsRead(BaseModel):
    """Serialized workspace configuration returned to the frontend shell."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    workspace_title: str
    display_name: str
    daily_intention_prompt: str
    timezone: str
    default_theme: Literal["light", "dark"]
    created_at: datetime
    updated_at: datetime


class WorkspaceSettingsUpdate(BaseModel):
    """Partial update payload for workspace preferences."""

    workspace_title: str | None = Field(default=None, min_length=1, max_length=80)
    display_name: str | None = Field(default=None, max_length=80)
    daily_intention_prompt: str | None = Field(default=None, min_length=1, max_length=240)
    timezone: str | None = Field(default=None, min_length=1, max_length=64)
    default_theme: Literal["light", "dark"] | None = None
