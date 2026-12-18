from datetime import datetime, timezone

from sqlalchemy import case, select
from sqlalchemy.orm import Session, selectinload

from app.models.goal import Goal
from app.models.goal_milestone import GoalMilestone
from app.schemas.dashboard import GoalMetrics
from app.schemas.goal import (
    GoalCreate,
    GoalHabitSummary,
    GoalRead,
    GoalTaskSummary,
    GoalUpdate,
    MilestoneCreate,
    MilestoneRead,
    MilestoneUpdate,
)

PRIORITY_ORDER = {"urgent": 0, "high": 1, "medium": 2, "low": 3}
STATUS_ORDER = {"in_progress": 0, "not_started": 1, "paused": 2, "completed": 3}


def _status_rank_expr():
    return case(
        (Goal.status == "in_progress", 0),
        (Goal.status == "not_started", 1),
        (Goal.status == "paused", 2),
        else_=3,
    )


def _sync_goal_milestone_progress(goal: Goal) -> None:
    """Keep Goal.progress synchronized when milestones exist."""
    total = len(goal.milestones)
    if total > 0:
        completed = sum(1 for m in goal.milestones if m.is_completed)
        goal.progress = round((completed / total) * 100)


def serialize_goal(goal: Goal) -> GoalRead:
    """Convert a Goal ORM instance (with preloaded milestones, tasks, habits) into GoalRead."""
    milestones = sorted(goal.milestones, key=lambda m: (m.sort_order, m.id))
    milestones_total = len(milestones)
    milestones_completed = sum(1 for m in milestones if m.is_completed)
    has_milestones = milestones_total > 0

    if has_milestones:
        progress_pct = round((milestones_completed / milestones_total) * 100)
    elif goal.status == "completed":
        progress_pct = 100
    else:
        progress_pct = goal.progress

    sorted_tasks = sorted(
        goal.tasks,
        key=lambda t: (
            1 if t.status == "done" else 0,
            PRIORITY_ORDER.get(t.priority, 3),
            t.due_date is None,
            t.due_date or datetime.max.date(),
            t.id,
        ),
    )
    open_tasks_count = sum(1 for t in sorted_tasks if t.status != "done")
    completed_tasks_count = sum(1 for t in sorted_tasks if t.status == "done")

    active_habits = sorted(
        (h for h in goal.habits if not h.is_archived),
        key=lambda h: h.id,
    )

    return GoalRead(
        id=goal.id,
        title=goal.title,
        description=goal.description,
        timeframe=goal.timeframe,
        status=goal.status,  # type: ignore[arg-type]
        progress=goal.progress,
        progress_pct=progress_pct,
        has_milestones=has_milestones,
        milestones_total=milestones_total,
        milestones_completed=milestones_completed,
        target_date=goal.target_date,
        color=goal.color,  # type: ignore[arg-type]
        is_archived=goal.is_archived,
        completed_at=goal.completed_at,
        milestones=[MilestoneRead.model_validate(m) for m in milestones],
        linked_tasks=[GoalTaskSummary.model_validate(t) for t in sorted_tasks],
        linked_habits=[GoalHabitSummary.model_validate(h) for h in active_habits],
        open_tasks_count=open_tasks_count,
        completed_tasks_count=completed_tasks_count,
        active_habits_count=len(active_habits),
        created_at=goal.created_at,
        updated_at=goal.updated_at,
    )


def list_goals(
    db: Session,
    *,
    status: str | None = None,
    include_archived: bool = False,
    search: str | None = None,
) -> list[GoalRead]:
    """List goals with milestones and linked tasks/habits."""
    stmt = (
        select(Goal)
        .options(
            selectinload(Goal.milestones),
            selectinload(Goal.tasks),
            selectinload(Goal.habits),
        )
        .order_by(
            Goal.is_archived.asc(),
            _status_rank_expr().asc(),
            case((Goal.target_date.is_(None), 1), else_=0).asc(),
            Goal.target_date.asc(),
            Goal.created_at.desc(),
        )
    )

    if not include_archived:
        stmt = stmt.where(Goal.is_archived.is_(False))

    if status == "active":
        stmt = stmt.where(Goal.status.in_(["not_started", "in_progress", "paused"]))
    elif status and status != "all":
        stmt = stmt.where(Goal.status == status)

    if search and search.strip():
        pattern = f"%{search.strip()}%"
        stmt = stmt.where(
            Goal.title.ilike(pattern)
            | Goal.description.ilike(pattern)
            | Goal.timeframe.ilike(pattern)
        )

    goals = list(db.scalars(stmt).all())
    return [serialize_goal(g) for g in goals]


def get_goal(db: Session, goal_id: int) -> Goal | None:
    """Fetch a single Goal ORM row with preloaded milestones, tasks, and habits."""
    return db.scalars(
        select(Goal)
        .options(
            selectinload(Goal.milestones),
            selectinload(Goal.tasks),
            selectinload(Goal.habits),
        )
        .where(Goal.id == goal_id)
    ).first()


def create_goal(db: Session, payload: GoalCreate) -> Goal:
    """Create and persist a new goal along with any initial milestones."""
    description = payload.description.strip() if payload.description else None
    timeframe = payload.timeframe.strip() if payload.timeframe else None
    completed_at = datetime.now(timezone.utc) if payload.status == "completed" else None

    goal = Goal(
        title=payload.title,
        description=description or None,
        timeframe=timeframe or None,
        status=payload.status,
        progress=100 if (payload.status == "completed" and not payload.milestones) else payload.progress,
        target_date=payload.target_date,
        color=payload.color,
        completed_at=completed_at,
    )
    db.add(goal)
    db.flush()

    for idx, ms in enumerate(payload.milestones):
        db.add(
            GoalMilestone(
                goal_id=goal.id,
                title=ms.title,
                due_date=ms.due_date,
                sort_order=ms.sort_order if ms.sort_order is not None else idx,
            )
        )

    if payload.milestones:
        goal.progress = 0

    db.commit()
    return get_goal(db, goal.id)  # type: ignore[return-value]


def update_goal(db: Session, goal: Goal, payload: GoalUpdate) -> Goal:
    """Apply partial updates to an existing goal."""
    updates = payload.model_dump(exclude_unset=True)

    for field, value in updates.items():
        if field in ("description", "timeframe") and isinstance(value, str):
            value = value.strip() or None
        setattr(goal, field, value)

    if "status" in updates:
        if updates["status"] == "completed":
            if goal.completed_at is None:
                goal.completed_at = datetime.now(timezone.utc)
            if not goal.milestones and "progress" not in updates:
                goal.progress = 100
        else:
            goal.completed_at = None

    if goal.milestones:
        _sync_goal_milestone_progress(goal)

    db.add(goal)
    db.commit()
    return get_goal(db, goal.id)  # type: ignore[return-value]


def delete_goal(db: Session, goal: Goal) -> None:
    """Delete a goal and its milestones (linked tasks/habits keep goal_id=NULL)."""
    db.delete(goal)
    db.commit()


def get_milestone(db: Session, goal_id: int, milestone_id: int) -> GoalMilestone | None:
    """Fetch a single GoalMilestone scoped to its parent goal."""
    return db.scalars(
        select(GoalMilestone).where(
            GoalMilestone.id == milestone_id,
            GoalMilestone.goal_id == goal_id,
        )
    ).first()


def add_milestone(db: Session, goal: Goal, payload: MilestoneCreate) -> Goal:
    """Create a new milestone on a goal and recalculate progress."""
    goal_id = goal.id
    next_order = (
        payload.sort_order
        if payload.sort_order is not None
        else (max((m.sort_order for m in goal.milestones), default=-1) + 1)
    )
    milestone = GoalMilestone(
        goal_id=goal_id,
        title=payload.title,
        due_date=payload.due_date,
        sort_order=next_order,
    )
    db.add(milestone)
    db.commit()
    db.expire_all()

    refreshed = get_goal(db, goal_id)
    if refreshed is not None:
        _sync_goal_milestone_progress(refreshed)
        db.commit()

    return get_goal(db, goal_id)  # type: ignore[return-value]


def update_milestone(
    db: Session,
    goal: Goal,
    milestone: GoalMilestone,
    payload: MilestoneUpdate,
) -> Goal:
    """Update a milestone's title, due date, order, or completion status."""
    goal_id = goal.id
    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(milestone, field, value)

    if "is_completed" in updates:
        if updates["is_completed"]:
            if milestone.completed_at is None:
                milestone.completed_at = datetime.now(timezone.utc)
        else:
            milestone.completed_at = None

    db.add(milestone)
    db.commit()
    db.expire_all()

    refreshed = get_goal(db, goal_id)
    if refreshed is not None:
        _sync_goal_milestone_progress(refreshed)
        db.commit()

    return get_goal(db, goal_id)  # type: ignore[return-value]


def delete_milestone(db: Session, goal: Goal, milestone: GoalMilestone) -> Goal:
    """Remove a milestone from a goal and recalculate progress."""
    goal_id = goal.id
    db.delete(milestone)
    db.commit()
    db.expire_all()

    refreshed = get_goal(db, goal_id)
    if refreshed is not None:
        _sync_goal_milestone_progress(refreshed)
        db.commit()

    return get_goal(db, goal_id)  # type: ignore[return-value]


def get_goal_metrics(goals: list[GoalRead]) -> GoalMetrics:
    """Compute aggregate goal and milestone progress metrics for the dashboard."""
    non_archived = [g for g in goals if not g.is_archived]
    active_goals = [g for g in non_archived if g.status != "completed"]
    completed_goals = [g for g in non_archived if g.status == "completed"]

    milestones_total = sum(g.milestones_total for g in non_archived)
    milestones_completed = sum(g.milestones_completed for g in non_archived)
    avg_progress_pct = (
        round(sum(g.progress_pct for g in non_archived) / len(non_archived))
        if non_archived
        else 0
    )

    return GoalMetrics(
        active_goals=len(active_goals),
        completed_goals=len(completed_goals),
        milestones_completed=milestones_completed,
        milestones_total=milestones_total,
        avg_progress_pct=avg_progress_pct,
    )
