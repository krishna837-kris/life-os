from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field


class DailyCheckinRead(BaseModel):
    """Serialized daily focus and check-in record."""

    model_config = ConfigDict(from_attributes=True)

    id: int | None = None
    checkin_date: date
    top_priority: str | None = None
    priority_completed: bool = False
    energy_level: int | None = None
    mood: str | None = None
    reflection: str | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None


class DailyCheckinUpsert(BaseModel):
    """Payload to create or update a daily focus and check-in entry."""

    top_priority: str | None = Field(default=None, max_length=280)
    priority_completed: bool | None = None
    energy_level: int | None = Field(default=None, ge=1, le=5)
    mood: str | None = Field(default=None, max_length=32)
    reflection: str | None = Field(default=None, max_length=2000)
