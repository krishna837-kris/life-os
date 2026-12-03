"""Create Phase 2 core shell tables

Revision ID: 0001_phase2_core_shell
Revises:
Create Date: 2026-12-03 18:40:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "0001_phase2_core_shell"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        "workspace_settings",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("workspace_title", sa.String(length=80), server_default="LifeOS", nullable=False),
        sa.Column("display_name", sa.String(length=80), server_default="", nullable=False),
        sa.Column(
            "daily_intention_prompt",
            sa.String(length=240),
            server_default="What is the one thing that would make today feel complete?",
            nullable=False,
        ),
        sa.Column("timezone", sa.String(length=64), server_default="UTC", nullable=False),
        sa.Column("default_theme", sa.String(length=16), server_default="light", nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_workspace_settings")),
    )

    op.create_table(
        "daily_checkins",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("checkin_date", sa.Date(), nullable=False),
        sa.Column("top_priority", sa.String(length=280), nullable=True),
        sa.Column("priority_completed", sa.Boolean(), server_default="false", nullable=False),
        sa.Column("energy_level", sa.Integer(), nullable=True),
        sa.Column("mood", sa.String(length=32), nullable=True),
        sa.Column("reflection", sa.Text(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_daily_checkins")),
        sa.UniqueConstraint("checkin_date", name=op.f("uq_daily_checkins_checkin_date")),
    )
    op.create_index(op.f("ix_daily_checkins_checkin_date"), "daily_checkins", ["checkin_date"], unique=True)

    op.create_table(
        "inbox_items",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("content", sa.String(length=500), nullable=False),
        sa.Column("category", sa.String(length=24), server_default="note", nullable=False),
        sa.Column("is_pinned", sa.Boolean(), server_default="false", nullable=False),
        sa.Column("is_done", sa.Boolean(), server_default="false", nullable=False),
        sa.Column("is_archived", sa.Boolean(), server_default="false", nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_inbox_items")),
    )
    op.create_index(op.f("ix_inbox_items_category"), "inbox_items", ["category"], unique=False)
    op.create_index(op.f("ix_inbox_items_is_archived"), "inbox_items", ["is_archived"], unique=False)


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index(op.f("ix_inbox_items_is_archived"), table_name="inbox_items")
    op.drop_index(op.f("ix_inbox_items_category"), table_name="inbox_items")
    op.drop_table("inbox_items")
    op.drop_index(op.f("ix_daily_checkins_checkin_date"), table_name="daily_checkins")
    op.drop_table("daily_checkins")
    op.drop_table("workspace_settings")
