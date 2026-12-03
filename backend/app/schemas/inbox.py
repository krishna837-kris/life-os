from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

InboxCategory = Literal["task", "idea", "note"]


class InboxItemCreate(BaseModel):
    """Payload to capture a new item into the LifeOS quick inbox."""

    content: str = Field(..., min_length=1, max_length=500)
    category: InboxCategory = "note"
    is_pinned: bool = False

    @field_validator("content")
    @classmethod
    def strip_non_empty_content(cls, value: str) -> str:
        """Trim surrounding whitespace and reject blank captures."""
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Content cannot be empty")
        return cleaned


class InboxItemUpdate(BaseModel):
    """Partial update payload for editing, pinning, completing, or archiving an inbox item."""

    content: str | None = Field(default=None, min_length=1, max_length=500)
    category: InboxCategory | None = None
    is_pinned: bool | None = None
    is_done: bool | None = None
    is_archived: bool | None = None

    @field_validator("content")
    @classmethod
    def strip_optional_content(cls, value: str | None) -> str | None:
        """Trim surrounding whitespace when content is provided."""
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Content cannot be empty")
        return cleaned


class InboxItemRead(BaseModel):
    """Serialized quick-capture inbox item."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    content: str
    category: InboxCategory
    is_pinned: bool
    is_done: bool
    is_archived: bool
    created_at: datetime
    updated_at: datetime
