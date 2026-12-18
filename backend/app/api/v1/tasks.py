from datetime import date
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.task import TaskCreate, TaskPriority, TaskRead, TaskStatus, TaskUpdate
from app.services import daily_service, task_service
from app.services.task_service import GoalNotFoundError, ProjectNotFoundError

router = APIRouter(prefix="/tasks", tags=["Tasks"])


@router.get("", response_model=list[TaskRead])
def list_tasks(
    db: Session = Depends(get_db),
    status_filter: Annotated[
        Literal["all", "open", TaskStatus] | None, Query(alias="status")
    ] = None,
    priority: Annotated[TaskPriority | None, Query()] = None,
    project_id: Annotated[int | None, Query()] = None,
    goal_id: Annotated[int | None, Query()] = None,
    unassigned: Annotated[bool, Query()] = False,
    due_filter: Annotated[
        Literal["all", "today", "overdue", "upcoming", "none"] | None, Query()
    ] = None,
    target_date: Annotated[date | None, Query()] = None,
    search: Annotated[str | None, Query()] = None,
    limit: Annotated[int, Query(ge=1, le=200)] = 200,
):
    """List tasks with optional status, priority, project, goal, due date, and text filters."""
    today = target_date or daily_service.resolve_today_date(db)
    return task_service.list_tasks(
        db,
        status=status_filter,
        priority=priority,
        project_id=project_id,
        goal_id=goal_id,
        unassigned=unassigned,
        due_filter=due_filter,
        today=today,
        search=search,
        limit=limit,
    )


@router.post("", response_model=TaskRead, status_code=status.HTTP_201_CREATED)
def create_task(payload: TaskCreate, db: Session = Depends(get_db)):
    """Create a new task."""
    try:
        return task_service.create_task(db, payload)
    except (ProjectNotFoundError, GoalNotFoundError) as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc


@router.patch("/{task_id}", response_model=TaskRead)
def update_task(
    task_id: int,
    payload: TaskUpdate,
    db: Session = Depends(get_db),
):
    """Update an existing task's fields or completion status."""
    task = task_service.get_task(db, task_id)
    if task is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Task {task_id} not found",
        )
    try:
        return task_service.update_task(db, task, payload)
    except (ProjectNotFoundError, GoalNotFoundError) as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc


@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_task(task_id: int, db: Session = Depends(get_db)):
    """Delete a task permanently."""
    task = task_service.get_task(db, task_id)
    if task is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Task {task_id} not found",
        )
    task_service.delete_task(db, task)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
