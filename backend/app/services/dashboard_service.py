from datetime import date

from sqlalchemy.orm import Session

from app.schemas.dashboard import DashboardOverview, ModuleCardSummary
from app.schemas.inbox import InboxItemRead
from app.schemas.settings import WorkspaceSettingsRead
from app.schemas.task import TaskRead
from app.services.daily_service import (
    count_recent_checkins,
    get_checkin_for_date,
    resolve_today_date,
)
from app.services.goal_service import get_goal_metrics, list_goals
from app.services.habit_service import get_habit_metrics, list_habits
from app.services.health_service import get_health_metrics
from app.services.inbox_service import get_inbox_metrics, list_inbox_items
from app.services.journal_service import get_journal_metrics, list_journal_entries
from app.services.review_service import get_review_metrics
from app.services.settings_service import get_or_create_settings
from app.services.task_service import get_task_metrics, list_upcoming_tasks


def get_dashboard_overview(
    db: Session, target_date: date | None = None
) -> DashboardOverview:
    """Assemble the unified overview payload for the LifeOS Dashboard."""
    settings = get_or_create_settings(db)
    today = target_date or resolve_today_date(db)
    today_checkin = get_checkin_for_date(db, today)
    recent_checkins_count = count_recent_checkins(db, today, days=7)
    inbox_metrics = get_inbox_metrics(db)
    recent_items = list_inbox_items(db, archived=False, limit=6)
    task_metrics = get_task_metrics(db, today)
    upcoming_tasks = list_upcoming_tasks(db, limit=5)
    today_habits = list_habits(db, include_archived=False, today=today, history_days=7)
    habit_metrics = get_habit_metrics(today_habits)
    all_goals = list_goals(db, include_archived=False)
    goal_metrics = get_goal_metrics(all_goals)
    active_goals = [g for g in all_goals if g.status != "completed"][:4]
    journal_metrics = get_journal_metrics(db, today)
    recent_journal_entries = list_journal_entries(db, include_archived=False, limit=4)
    health_metrics = get_health_metrics(db, today)
    review_metrics = get_review_metrics(db)

    modules = [
        ModuleCardSummary(
            id="inbox",
            name="Quick Inbox",
            description="Capture tasks, ideas, and fleeting notes before organizing them.",
            route="/inbox",
            status="active",
            count_label=f"{inbox_metrics.active_total} active",
        ),
        ModuleCardSummary(
            id="tasks",
            name="Tasks & Projects",
            description="Structured to-dos, priorities, due dates, and project grouping.",
            route="/tasks",
            status="active",
            count_label=f"{task_metrics.total_open} open",
        ),
        ModuleCardSummary(
            id="habits",
            name="Habits & Routines",
            description="Daily habit check-ins, streaks, and consistency heatmaps.",
            route="/habits",
            status="active",
            count_label=f"{habit_metrics.completed_today}/{habit_metrics.active_habits} today",
        ),
        ModuleCardSummary(
            id="goals",
            name="Goals & Milestones",
            description="Quarterly objectives, key results, and long-horizon tracking.",
            route="/goals",
            status="active",
            count_label=f"{goal_metrics.active_goals} active",
        ),
        ModuleCardSummary(
            id="journal",
            name="Journal & Notes",
            description="Long-form daily logs, reflections, and searchable knowledge notes.",
            route="/journal",
            status="active",
            count_label=f"{journal_metrics.total_entries} entries",
        ),
        ModuleCardSummary(
            id="health",
            name="Health & Fitness",
            description="Workouts, sleep duration, steps, hydration, and daily biometrics.",
            route="/health",
            status="active",
            count_label=f"{health_metrics.workouts_this_week} workouts/wk",
        ),
        ModuleCardSummary(
            id="reviews",
            name="Reviews",
            description="Weekly and monthly retrospectives rolling up metrics from every module.",
            route="/reviews",
            status="active",
            count_label=f"{review_metrics.completed_reviews} completed",
        ),
    ]

    return DashboardOverview(
        settings=WorkspaceSettingsRead.model_validate(settings),
        today_checkin=today_checkin,
        recent_checkins_count=recent_checkins_count,
        inbox_metrics=inbox_metrics,
        recent_inbox_items=[InboxItemRead.model_validate(item) for item in recent_items],
        task_metrics=task_metrics,
        upcoming_tasks=[TaskRead.model_validate(t) for t in upcoming_tasks],
        habit_metrics=habit_metrics,
        today_habits=today_habits,
        goal_metrics=goal_metrics,
        active_goals=active_goals,
        journal_metrics=journal_metrics,
        recent_journal_entries=recent_journal_entries,
        health_metrics=health_metrics,
        review_metrics=review_metrics,
        modules=modules,
    )
