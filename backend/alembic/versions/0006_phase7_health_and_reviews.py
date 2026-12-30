"""Create Phase 7 health tables (workouts, health_logs) and Phase 8 reviews table

Revision ID: 0006_phase7_8_health_reviews
Revises: 0005_phase6_journal_notes
Create Date: 2026-12-21 19:05:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "0006_phase7_8_health_reviews"
down_revision: Union[str, None] = "0005_phase6_journal_notes"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        "workouts",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("workout_date", sa.Date(), nullable=False),
        sa.Column("title", sa.String(length=160), nullable=False),
        sa.Column("workout_type", sa.String(length=32), server_default="strength", nullable=False),
        sa.Column("duration_minutes", sa.Integer(), nullable=False),
        sa.Column("intensity", sa.String(length=16), server_default="moderate", nullable=False),
        sa.Column("calories_burned", sa.Integer(), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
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
        sa.PrimaryKeyConstraint("id", name=op.f("pk_workouts")),
    )
    op.create_index(op.f("ix_workouts_workout_date"), "workouts", ["workout_date"], unique=False)
    op.create_index(op.f("ix_workouts_workout_type"), "workouts", ["workout_type"], unique=False)

    op.create_table(
        "health_logs",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("log_date", sa.Date(), nullable=False),
        sa.Column("sleep_hours", sa.Float(), nullable=True),
        sa.Column("sleep_quality", sa.Integer(), nullable=True),
        sa.Column("steps", sa.Integer(), nullable=True),
        sa.Column("water_ml", sa.Integer(), nullable=True),
        sa.Column("weight_kg", sa.Float(), nullable=True),
        sa.Column("resting_hr", sa.Integer(), nullable=True),
        sa.Column("energy_rating", sa.Integer(), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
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
        sa.PrimaryKeyConstraint("id", name=op.f("pk_health_logs")),
    )
    op.create_index(op.f("ix_health_logs_log_date"), "health_logs", ["log_date"], unique=True)

    op.create_table(
        "reviews",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("period_type", sa.String(length=16), nullable=False),
        sa.Column("period_start", sa.Date(), nullable=False),
        sa.Column("period_end", sa.Date(), nullable=False),
        sa.Column("title", sa.String(length=160), nullable=False),
        sa.Column("status", sa.String(length=16), server_default="draft", nullable=False),
        sa.Column("overall_rating", sa.Integer(), nullable=True),
        sa.Column("highlights", sa.Text(), server_default="", nullable=False),
        sa.Column("challenges", sa.Text(), server_default="", nullable=False),
        sa.Column("lessons_learned", sa.Text(), server_default="", nullable=False),
        sa.Column("next_focus", sa.Text(), server_default="", nullable=False),
        sa.Column("snapshot", sa.JSON(), nullable=True),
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
        sa.PrimaryKeyConstraint("id", name=op.f("pk_reviews")),
        sa.UniqueConstraint("period_type", "period_start", name="uq_reviews_period_type_start"),
    )
    op.create_index(op.f("ix_reviews_period_type"), "reviews", ["period_type"], unique=False)
    op.create_index(op.f("ix_reviews_period_start"), "reviews", ["period_start"], unique=False)
    op.create_index(op.f("ix_reviews_status"), "reviews", ["status"], unique=False)


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index(op.f("ix_reviews_status"), table_name="reviews")
    op.drop_index(op.f("ix_reviews_period_start"), table_name="reviews")
    op.drop_index(op.f("ix_reviews_period_type"), table_name="reviews")
    op.drop_table("reviews")

    op.drop_index(op.f("ix_health_logs_log_date"), table_name="health_logs")
    op.drop_table("health_logs")

    op.drop_index(op.f("ix_workouts_workout_type"), table_name="workouts")
    op.drop_index(op.f("ix_workouts_workout_date"), table_name="workouts")
    op.drop_table("workouts")
