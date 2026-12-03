from pydantic import BaseModel

from app.schemas.daily import DailyCheckinRead
from app.schemas.inbox import InboxItemRead
from app.schemas.settings import WorkspaceSettingsRead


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


class DashboardOverview(BaseModel):
    """Unified payload powering the LifeOS Dashboard Overview page."""

    settings: WorkspaceSettingsRead
    today_checkin: DailyCheckinRead
    recent_checkins_count: int
    inbox_metrics: InboxMetrics
    recent_inbox_items: list[InboxItemRead]
    modules: list[ModuleCardSummary]
