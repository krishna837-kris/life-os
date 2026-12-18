from datetime import date, datetime, timezone

from sqlalchemy import case, func, select
from sqlalchemy.orm import Session, selectinload

from app.models.goal import Goal
from app.models.task import Task
from app.schemas.dashboard import TaskMetrics
from app.schemas.task import TaskCreate, TaskUpdate
from app.services.project_service import get_project


class ProjectNotFoundError(LookupError):
    """Raised when a referenced project_id does not exist."""


class GoalNotFoundError(LookupError):
    """Raised when a referenced goal_id does not exist."""


def _priority_rank_expr():
    return case(
        (Task.priority == "urgent", 0),
        (Task.priority == "high", 1),
        (Task.priority == "medium", 2),
        else_=3,
    )


def _status_rank_expr():
    return case(
        (Task.status == "in_progress", 0),
        (Task.status == "todo", 1),
        else_=2,
    )


def list_tasks(
    db: Session,
    *,
    status: str | None = None,
    priority: str | None = None,
    project_id: int | None = None,
    goal_id: int | None = None,
    unassigned: bool = False,
    due_filter: str | None = None,
    today: date | None = None,
    search: str | None = None,
    limit: int = 200,
) -> list[Task]:
    """Return tasks matching status, priority, project, goal, due date, and text filters."""
    stmt = select(Task).options(
        selectinload(Task.project),
        selectinload(Task.goal),
    )

    if status == "open":
        stmt = stmt.where(Task.status != "done")
    elif status and status != "all":
        stmt = stmt.where(Task.status == status)

    if priority and priority != "all":
        stmt = stmt.where(Task.priority == priority)

    if unassigned:
        stmt = stmt.where(Task.project_id.is_(None))
    elif project_id is not None:
        stmt = stmt.where(Task.project_id == project_id)

    if goal_id is not None:
        stmt = stmt.where(Task.goal_id == goal_id)

    if due_filter and due_filter != "all":
        ref_today = today or date.today()
        if due_filter == "today":
            stmt = stmt.where(Task.due_date == ref_today)
        elif due_filter == "overdue":
            stmt = stmt.where(Task.due_date.is_not(None), Task.due_date < ref_today, Task.status != "done")
        elif due_filter == "upcoming":
            stmt = stmt.where(Task.due_date.is_not(None), Task.due_date >= ref_today)
        elif due_filter == "none":
            stmt = stmt.where(Task.due_date.is_(None))

    if search and search.strip():
        pattern = f"%{search.strip()}%"
        stmt = stmt.where(
            Task.title.ilike(pattern) | Task.description.ilike(pattern)
        )

    stmt = stmt.order_by(
        _status_rank_expr().asc(),
        _priority_rank_expr().asc(),
        case((Task.due_date.is_(None), 1), else_=0).asc(),
        Task.due_date.asc(),
        Task.created_at.desc(),
    ).limit(limit)

    return list(db.scalars(stmt).all())


def get_task(db: Session, task_id: int) -> Task | None:
    """Fetch a single task with its project and goal relations."""
    return db.scalars(
        select(Task)
        .options(selectinload(Task.project), selectinload(Task.goal))
        .where(Task.id == task_id)
    ).first()


def create_task(db: Session, payload: TaskCreate) -> Task:
    """Create and persist a new task, validating project and goal links if supplied."""
    if payload.project_id is not None and get_project(db, payload.project_id) is None:
        raise ProjectNotFoundError(f"Project {payload.project_id} not found")
    if payload.goal_id is not None and db.get(Goal, payload.goal_id) is None:
        raise GoalNotFoundError(f"Goal {payload.goal_id} not found")

    description = payload.description.strip() if payload.description else None
    completed_at = datetime.now(timezone.utc) if payload.status == "done" else None

    task = Task(
        title=payload.title,
        description=description or None,
        status=payload.status,
        priority=payload.priority,
        due_date=payload.due_date,
        project_id=payload.project_id,
        goal_id=payload.goal_id,
        completed_at=completed_at,
    )
    db.add(task)
    db.commit()
    return get_task(db, task.id)  # type: ignore[return-value]


def update_task(db: Session, task: Task, payload: TaskUpdate) -> Task:
    """Apply partial updates to an existing task and maintain completed_at."""
    updates = payload.model_dump(exclude_unset=True)

    if "project_id" in updates and updates["project_id"] is not None:
        if get_project(db, updates["project_id"]) is None:
            raise ProjectNotFoundError(f"Project {updates['project_id']} not found")

    if "goal_id" in updates and updates["goal_id"] is not None:
        if db.get(Goal, updates["goal_id"]) is None:
            raise GoalNotFoundError(f"Goal {updates['goal_id']} not found")

    for field, value in updates.items():
        if field == "description" and isinstance(value, str):
            value = value.strip() or None
        setattr(task, field, value)

    if "status" in updates:
        if updates["status"] == "done" and task.completed_at is None:
            task.completed_at = datetime.now(timezone.utc)
        elif updates["status"] != "done":
            task.completed_at = None

    db.add(task)
    db.commit()
    return get_task(db, task.id)  # type: ignore[return-value]


def delete_task(db: Session, task: Task) -> None:
    """Permanently delete a task."""
    db.delete(task)
    db.commit()


def get_task_metrics(db: Session, today: date) -> TaskMetrics:
    """Compute aggregate task counters for the dashboard."""
    row = db.execute(
        select(
            func.coalesce(
                func.sum(case((Task.status != "done", 1), else_=0)), 0
            ).label("total_open"),
            func.coalesce(
                func.sum(case((Task.status == "in_progress", 1), else_=0)), 0
            ).label("in_progress"),
            func.coalesce(
                func.sum(
                    case(
                        ((Task.status != "done") & (Task.due_date == today), 1),
                        else_=0,
                    )
                ),
                0,
            ).label("due_today"),
            func.coalesce(
                func.sum(
                    case(
                        (
                            (Task.status != "done")
                            & Task.due_date.is_not(None)
                            & (Task.due_date < today),
                            1,
                        ),
                        else_=0,
                    )
                ),
                0,
            ).label("overdue"),
            func.coalesce(
                func.sum(case((Task.status == "done", 1), else_=0)), 0
            ).label("completed_total"),
        )
    ).one()

    return TaskMetrics(
        total_open=int(row.total_open),
        in_progress=int(row.in_progress),
        due_today=int(row.due_today),
        overdue=int(row.overdue),
        completed_total=int(row.completed_total),
    )


def list_upcoming_tasks(db: Session, limit: int = 5) -> list[Task]:
    """Return top open tasks ordered by priority and nearest due date."""
    return list_tasks(db, status="open", limit=limit)
