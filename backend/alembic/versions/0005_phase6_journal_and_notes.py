"""Create Phase 6 journal_entries table

Revision ID: 0005_phase6_journal_notes
Revises: 0004_phase5_goals_milestones
Create Date: 2026-12-14 19:55:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "0005_phase6_journal_notes"
down_revision: Union[str, None] = "0004_phase5_goals_milestones"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        "journal_entries",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("content", sa.Text(), server_default="", nullable=False),
        sa.Column("entry_type", sa.String(length=24), server_default="daily", nullable=False),
        sa.Column("entry_date", sa.Date(), nullable=False),
        sa.Column("mood", sa.String(length=32), nullable=True),
        sa.Column("tags", sa.JSON(), server_default="[]", nullable=False),
        sa.Column("is_pinned", sa.Boolean(), server_default="false", nullable=False),
        sa.Column("is_archived", sa.Boolean(), server_default="false", nullable=False),
        sa.Column("source_checkin_date", sa.Date(), nullable=True),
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
        sa.PrimaryKeyConstraint("id", name=op.f("pk_journal_entries")),
    )
    op.create_index(op.f("ix_journal_entries_entry_type"), "journal_entries", ["entry_type"], unique=False)
    op.create_index(op.f("ix_journal_entries_entry_date"), "journal_entries", ["entry_date"], unique=False)
    op.create_index(op.f("ix_journal_entries_is_pinned"), "journal_entries", ["is_pinned"], unique=False)
    op.create_index(op.f("ix_journal_entries_is_archived"), "journal_entries", ["is_archived"], unique=False)
    op.create_index(
        op.f("ix_journal_entries_source_checkin_date"),
        "journal_entries",
        ["source_checkin_date"],
        unique=False,
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index(op.f("ix_journal_entries_source_checkin_date"), table_name="journal_entries")
    op.drop_index(op.f("ix_journal_entries_is_archived"), table_name="journal_entries")
    op.drop_index(op.f("ix_journal_entries_is_pinned"), table_name="journal_entries")
    op.drop_index(op.f("ix_journal_entries_entry_date"), table_name="journal_entries")
    op.drop_index(op.f("ix_journal_entries_entry_type"), table_name="journal_entries")
    op.drop_table("journal_entries")
