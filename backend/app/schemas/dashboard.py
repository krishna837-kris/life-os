from pydantic import BaseModel

from app.schemas.daily import DailyCheckinRead
from app.schemas.goal import GoalRead
from app.schemas.habit import HabitRead
from app.schemas.inbox import InboxItemRead
from app.schemas.journal import JournalEntryRead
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


class HabitMetrics(BaseModel):
    """Aggregate counts for active habits and today's completion rate."""

    active_habits: int
    completed_today: int
    completion_rate_today: int
    best_active_streak: int


class GoalMetrics(BaseModel):
    """Aggregate counts and progress for active goals and milestones."""

    active_goals: int
    completed_goals: int
    milestones_completed: int
    milestones_total: int
    avg_progress_pct: int


class JournalMetrics(BaseModel):
    """Aggregate counts for active journal entries and notes."""

    total_entries: int
    entries_this_week: int
    pinned_count: int
    unique_tags_count: int


class DashboardOverview(BaseModel):
    """Unified payload powering the LifeOS Dashboard Overview page."""

    settings: WorkspaceSettingsRead
    today_checkin: DailyCheckinRead
    recent_checkins_count: int
    inbox_metrics: InboxMetrics
    recent_inbox_items: list[InboxItemRead]
    task_metrics: TaskMetrics
    upcoming_tasks: list[TaskRead]
    habit_metrics: HabitMetrics
    today_habits: list[HabitRead]
    goal_metrics: GoalMetrics
    active_goals: list[GoalRead]
    journal_metrics: JournalMetrics
    recent_journal_entries: list[JournalEntryRead]
    modules: list[ModuleCardSummary]
