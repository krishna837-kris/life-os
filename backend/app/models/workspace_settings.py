from sqlalchemy import Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.models.mixins import TimestampMixin


class WorkspaceSettings(TimestampMixin, Base):
    """Stores personal workspace preferences for the LifeOS shell and dashboard."""

    __tablename__ = "workspace_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    workspace_title: Mapped[str] = mapped_column(
        String(80), nullable=False, default="LifeOS", server_default="LifeOS"
    )
    display_name: Mapped[str] = mapped_column(
        String(80), nullable=False, default="", server_default=""
    )
    daily_intention_prompt: Mapped[str] = mapped_column(
        String(240),
        nullable=False,
        default="What is the one thing that would make today feel complete?",
        server_default="What is the one thing that would make today feel complete?",
    )
    timezone: Mapped[str] = mapped_column(
        String(64), nullable=False, default="UTC", server_default="UTC"
    )
    default_theme: Mapped[str] = mapped_column(
        String(16), nullable=False, default="light", server_default="light"
    )
