from sqlalchemy import Boolean, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.mixins import TimestampMixin


class Habit(TimestampMixin, Base):
    """Represents a recurring daily or weekly habit tracked in LifeOS."""

    __tablename__ = "habits"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    description: Mapped[str | None] = mapped_column(String(300), nullable=True)
    cadence: Mapped[str] = mapped_column(
        String(16), nullable=False, default="daily", server_default="daily"
    )
    target_per_week: Mapped[int] = mapped_column(
        Integer, nullable=False, default=7, server_default="7"
    )
    color: Mapped[str] = mapped_column(
        String(24), nullable=False, default="emerald", server_default="emerald"
    )
    goal_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("goals.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    is_archived: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="false", index=True
    )

    goal: Mapped["Goal | None"] = relationship("Goal", back_populates="habits")
    logs: Mapped[list["HabitLog"]] = relationship(
        "HabitLog",
        back_populates="habit",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
