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
from app.services.inbox_service import get_inbox_metrics, list_inbox_items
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
            route="/modules/habits",
            status="planned",
            count_label="Planned",
        ),
        ModuleCardSummary(
            id="goals",
            name="Goals & Milestones",
            description="Quarterly objectives, key results, and long-horizon tracking.",
            route="/modules/goals",
            status="planned",
            count_label="Planned",
        ),
        ModuleCardSummary(
            id="journal",
            name="Journal & Notes",
            description="Long-form daily logs, reflections, and searchable knowledge notes.",
            route="/modules/journal",
            status="planned",
            count_label="Planned",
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
        modules=modules,
    )
