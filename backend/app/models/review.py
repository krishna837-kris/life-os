from datetime import date
from typing import Any

from sqlalchemy import Date, Integer, JSON, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.models.mixins import TimestampMixin


class Review(TimestampMixin, Base):
    """Structured weekly or monthly LifeOS review with cross-module metric snapshots."""

    __tablename__ = "reviews"
    __table_args__ = (
        UniqueConstraint(
            "period_type", "period_start", name="uq_reviews_period_type_start"
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    period_type: Mapped[str] = mapped_column(String(16), nullable=False, index=True)
    period_start: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    period_end: Mapped[date] = mapped_column(Date, nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    status: Mapped[str] = mapped_column(
        String(16), nullable=False, default="draft", server_default="draft", index=True
    )
    overall_rating: Mapped[int | None] = mapped_column(Integer, nullable=True)
    highlights: Mapped[str] = mapped_column(
        Text, nullable=False, default="", server_default=""
    )
    challenges: Mapped[str] = mapped_column(
        Text, nullable=False, default="", server_default=""
    )
    lessons_learned: Mapped[str] = mapped_column(
        Text, nullable=False, default="", server_default=""
    )
    next_focus: Mapped[str] = mapped_column(
        Text, nullable=False, default="", server_default=""
    )
    snapshot: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)
