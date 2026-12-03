from datetime import date

from sqlalchemy import Boolean, Date, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.models.mixins import TimestampMixin


class DailyCheckin(TimestampMixin, Base):
    """Stores daily focus, energy, mood, and reflection entries keyed by calendar date."""

    __tablename__ = "daily_checkins"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    checkin_date: Mapped[date] = mapped_column(
        Date, unique=True, index=True, nullable=False
    )
    top_priority: Mapped[str | None] = mapped_column(String(280), nullable=True)
    priority_completed: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="false"
    )
    energy_level: Mapped[int | None] = mapped_column(Integer, nullable=True)
    mood: Mapped[str | None] = mapped_column(String(32), nullable=True)
    reflection: Mapped[str | None] = mapped_column(Text, nullable=True)
