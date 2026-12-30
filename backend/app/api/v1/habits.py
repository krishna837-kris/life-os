from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.habit import HabitCreate, HabitLogToggle, HabitRead, HabitUpdate
from app.services import daily_service, habit_service
from app.services.habit_service import GoalNotFoundError

router = APIRouter(prefix="/habits", tags=["Habits"])


@router.get("", response_model=list[HabitRead])
def list_habits(
    db: Session = Depends(get_db),
    include_archived: Annotated[bool, Query()] = False,
    goal_id: Annotated[int | None, Query()] = None,
    target_date: Annotated[date | None, Query()] = None,
    history_days: Annotated[int, Query(ge=7, le=30)] = 14,
):
    """List habits with computed streaks and recent daily history."""
    today = target_date or daily_service.resolve_today_date(db)
    return habit_service.list_habits(
        db,
        include_archived=include_archived,
        goal_id=goal_id,
        today=today,
        history_days=history_days,
    )


@router.post("", response_model=HabitRead, status_code=status.HTTP_201_CREATED)
def create_habit(
    payload: HabitCreate,
    db: Session = Depends(get_db),
    target_date: Annotated[date | None, Query()] = None,
    history_days: Annotated[int, Query(ge=7, le=30)] = 14,
):
    """Create a new daily or weekly habit."""
    today = target_date or daily_service.resolve_today_date(db)
    try:
        habit = habit_service.create_habit(db, payload)
    except GoalNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc
    return habit_service.serialize_habit(habit, today, history_days=history_days)


@router.patch("/{habit_id}", response_model=HabitRead)
def update_habit(
    habit_id: int,
    payload: HabitUpdate,
    db: Session = Depends(get_db),
    target_date: Annotated[date | None, Query()] = None,
    history_days: Annotated[int, Query(ge=7, le=30)] = 14,
):
    """Update a habit's name, cadence, weekly target, color, goal link, or archive state."""
    habit = habit_service.get_habit(db, habit_id)
    if habit is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Habit {habit_id} not found",
        )
    today = target_date or daily_service.resolve_today_date(db)
    try:
        updated = habit_service.update_habit(db, habit, payload)
    except GoalNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc
    return habit_service.serialize_habit(updated, today, history_days=history_days)


@router.post("/{habit_id}/check-in", response_model=HabitRead)
def toggle_habit_check_in(
    habit_id: int,
    payload: HabitLogToggle | None = None,
    db: Session = Depends(get_db),
    target_date: Annotated[date | None, Query()] = None,
    history_days: Annotated[int, Query(ge=7, le=30)] = 14,
):
    """Toggle or set a habit completion for a calendar date (defaults to today)."""
    habit = habit_service.get_habit(db, habit_id)
    if habit is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Habit {habit_id} not found",
        )
    today = target_date or daily_service.resolve_today_date(db)
    body = payload or HabitLogToggle()
    log_date = body.log_date or today
    updated = habit_service.toggle_habit_log(
        db,
        habit,
        log_date=log_date,
        completed=body.completed,
        note=body.note,
    )
    return habit_service.serialize_habit(updated, today, history_days=history_days)


@router.delete("/{habit_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_habit(habit_id: int, db: Session = Depends(get_db)):
    """Permanently delete a habit and all its logs."""
    habit = habit_service.get_habit(db, habit_id)
    if habit is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Habit {habit_id} not found",
        )
    habit_service.delete_habit(db, habit)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
