from datetime import date, datetime

from sqlalchemy import Boolean, Date, DateTime, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.mixins import TimestampMixin


class Goal(TimestampMixin, Base):
    """Time-bound LifeOS goal with measurable milestones and linked tasks/habits."""

    __tablename__ = "goals"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    timeframe: Mapped[str | None] = mapped_column(String(64), nullable=True)
    status: Mapped[str] = mapped_column(
        String(24), nullable=False, default="in_progress", server_default="in_progress", index=True
    )
    progress: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default="0"
    )
    target_date: Mapped[date | None] = mapped_column(Date, nullable=True, index=True)
    color: Mapped[str] = mapped_column(
        String(24), nullable=False, default="indigo", server_default="indigo"
    )
    is_archived: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="false", index=True
    )
    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    milestones: Mapped[list["GoalMilestone"]] = relationship(
        "GoalMilestone",
        back_populates="goal",
        cascade="all, delete-orphan",
        passive_deletes=True,
        order_by="GoalMilestone.sort_order.asc(), GoalMilestone.id.asc()",
    )
    tasks: Mapped[list["Task"]] = relationship(
        "Task",
        back_populates="goal",
        passive_deletes=True,
    )
    habits: Mapped[list["Habit"]] = relationship(
        "Habit",
        back_populates="goal",
        passive_deletes=True,
    )
