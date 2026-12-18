from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

JournalEntryType = Literal["daily", "note", "reflection"]


def _normalize_tags(raw_tags: list[str] | None) -> list[str]:
    """Normalize, deduplicate, and limit tag strings."""
    if not raw_tags:
        return []
    seen: set[str] = set()
    cleaned: list[str] = []
    for raw in raw_tags:
        tag = raw.strip().lstrip("#").lower()
        if not tag or tag in seen:
            continue
        seen.add(tag)
        cleaned.append(tag[:32])
        if len(cleaned) >= 12:
            break
    return cleaned


class JournalEntryCreate(BaseModel):
    """Payload to create a new journal entry or note."""

    title: str = Field(..., min_length=1, max_length=200)
    content: str = Field(default="", max_length=50000)
    entry_type: JournalEntryType = "daily"
    entry_date: date | None = None
    mood: str | None = Field(default=None, max_length=32)
    tags: list[str] = Field(default_factory=list)
    is_pinned: bool = False

    @field_validator("title")
    @classmethod
    def strip_non_empty_title(cls, value: str) -> str:
        """Trim surrounding whitespace and reject blank entry titles."""
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Journal entry title cannot be empty")
        return cleaned

    @field_validator("mood")
    @classmethod
    def strip_optional_mood(cls, value: str | None) -> str | None:
        """Normalize empty mood strings to None."""
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None

    @field_validator("tags")
    @classmethod
    def validate_tags(cls, value: list[str]) -> list[str]:
        """Normalize and deduplicate tag strings."""
        return _normalize_tags(value)


class JournalEntryUpdate(BaseModel):
    """Partial update payload for an existing journal entry."""

    title: str | None = Field(default=None, min_length=1, max_length=200)
    content: str | None = Field(default=None, max_length=50000)
    entry_type: JournalEntryType | None = None
    entry_date: date | None = None
    mood: str | None = Field(default=None, max_length=32)
    tags: list[str] | None = None
    is_pinned: bool | None = None
    is_archived: bool | None = None

    @field_validator("title")
    @classmethod
    def strip_optional_title(cls, value: str | None) -> str | None:
        """Trim surrounding whitespace when title is provided."""
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Journal entry title cannot be empty")
        return cleaned

    @field_validator("mood")
    @classmethod
    def strip_optional_mood(cls, value: str | None) -> str | None:
        """Normalize empty mood strings to None."""
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None

    @field_validator("tags")
    @classmethod
    def validate_optional_tags(cls, value: list[str] | None) -> list[str] | None:
        """Normalize and deduplicate tag strings when provided."""
        if value is None:
            return None
        return _normalize_tags(value)


class JournalCarryOverRequest(BaseModel):
    """Request to carry over a Daily Check-in reflection into Journal & Notes."""

    target_date: date | None = None
    title: str | None = Field(default=None, max_length=200)

    @field_validator("title")
    @classmethod
    def strip_optional_title(cls, value: str | None) -> str | None:
        """Normalize empty title strings to None."""
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class JournalTagSummary(BaseModel):
    """Tag name and frequency across journal entries."""

    tag: str
    count: int


class JournalEntryRead(BaseModel):
    """Serialized journal entry with computed word count and plain-text excerpt."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    content: str
    entry_type: JournalEntryType
    entry_date: date
    mood: str | None = None
    tags: list[str]
    is_pinned: bool
    is_archived: bool
    source_checkin_date: date | None = None
    word_count: int
    excerpt: str
    created_at: datetime
    updated_at: datetime
