from pydantic import BaseModel

from app.schemas.daily import DailyCheckinRead
from app.schemas.inbox import InboxItemRead
from app.schemas.settings import WorkspaceSettingsRead
from app.schemas.task import TaskRead


class ModuleCardSummary(BaseModel):
    """Metadata describing an active or planned LifeOS module for the shell and dashboard."""

    id: str
    name: str
    description: str
    route: str
    status: str
    count_label: str | None = None


class InboxMetrics(BaseModel):
    """Aggregate counts for quick-capture inbox items."""

    active_total: int
    open_tasks: int
    pinned_count: int
    archived_count: int


class TaskMetrics(BaseModel):
    """Aggregate counts for structured tasks."""

    total_open: int
    in_progress: int
    due_today: int
    overdue: int
    completed_total: int


class DashboardOverview(BaseModel):
    """Unified payload powering the LifeOS Dashboard Overview page."""

    settings: WorkspaceSettingsRead
    today_checkin: DailyCheckinRead
    recent_checkins_count: int
    inbox_metrics: InboxMetrics
    recent_inbox_items: list[InboxItemRead]
    task_metrics: TaskMetrics
    upcoming_tasks: list[TaskRead]
    modules: list[ModuleCardSummary]
