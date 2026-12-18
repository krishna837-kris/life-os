"""Create Phase 5 goals, goal_milestones, and task/habit goal links

Revision ID: 0004_phase5_goals_milestones
Revises: 0003_phase4_habits_routines
Create Date: 2026-12-04 18:30:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "0004_phase5_goals_milestones"
down_revision: Union[str, None] = "0003_phase4_habits_routines"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        "goals",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("title", sa.String(length=160), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("timeframe", sa.String(length=64), nullable=True),
        sa.Column("status", sa.String(length=24), server_default="in_progress", nullable=False),
        sa.Column("progress", sa.Integer(), server_default="0", nullable=False),
        sa.Column("target_date", sa.Date(), nullable=True),
        sa.Column("color", sa.String(length=24), server_default="indigo", nullable=False),
        sa.Column("is_archived", sa.Boolean(), server_default="false", nullable=False),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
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
        sa.PrimaryKeyConstraint("id", name=op.f("pk_goals")),
    )
    op.create_index(op.f("ix_goals_is_archived"), "goals", ["is_archived"], unique=False)
    op.create_index(op.f("ix_goals_status"), "goals", ["status"], unique=False)
    op.create_index(op.f("ix_goals_target_date"), "goals", ["target_date"], unique=False)

    op.create_table(
        "goal_milestones",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("goal_id", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("is_completed", sa.Boolean(), server_default="false", nullable=False),
        sa.Column("due_date", sa.Date(), nullable=True),
        sa.Column("sort_order", sa.Integer(), server_default="0", nullable=False),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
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
        sa.ForeignKeyConstraint(
            ["goal_id"],
            ["goals.id"],
            name=op.f("fk_goal_milestones_goal_id_goals"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_goal_milestones")),
    )
    op.create_index(
        op.f("ix_goal_milestones_goal_id"), "goal_milestones", ["goal_id"], unique=False
    )

    op.add_column("tasks", sa.Column("goal_id", sa.Integer(), nullable=True))
    op.create_index(op.f("ix_tasks_goal_id"), "tasks", ["goal_id"], unique=False)
    op.create_foreign_key(
        op.f("fk_tasks_goal_id_goals"),
        "tasks",
        "goals",
        ["goal_id"],
        ["id"],
        ondelete="SET NULL",
    )

    op.add_column("habits", sa.Column("goal_id", sa.Integer(), nullable=True))
    op.create_index(op.f("ix_habits_goal_id"), "habits", ["goal_id"], unique=False)
    op.create_foreign_key(
        op.f("fk_habits_goal_id_goals"),
        "habits",
        "goals",
        ["goal_id"],
        ["id"],
        ondelete="SET NULL",
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_constraint(op.f("fk_habits_goal_id_goals"), "habits", type_="foreignkey")
    op.drop_index(op.f("ix_habits_goal_id"), table_name="habits")
    op.drop_column("habits", "goal_id")

    op.drop_constraint(op.f("fk_tasks_goal_id_goals"), "tasks", type_="foreignkey")
    op.drop_index(op.f("ix_tasks_goal_id"), table_name="tasks")
    op.drop_column("tasks", "goal_id")

    op.drop_index(op.f("ix_goal_milestones_goal_id"), table_name="goal_milestones")
    op.drop_table("goal_milestones")

    op.drop_index(op.f("ix_goals_target_date"), table_name="goals")
    op.drop_index(op.f("ix_goals_status"), table_name="goals")
    op.drop_index(op.f("ix_goals_is_archived"), table_name="goals")
    op.drop_table("goals")
