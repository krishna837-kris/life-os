from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.health import (
    HealthLogRead,
    HealthLogUpsert,
    HealthSummary,
    WorkoutCreate,
    WorkoutRead,
    WorkoutType,
    WorkoutUpdate,
)
from app.services import daily_service, health_service

router = APIRouter(prefix="/health-fitness", tags=["Health & Fitness"])


@router.get("/summary", response_model=HealthSummary)
def read_health_summary(
    db: Session = Depends(get_db),
    target_date: Annotated[date | None, Query()] = None,
):
    """Return rolling weekly and 30-day Health & Fitness metrics."""
    today = target_date or daily_service.resolve_today_date(db)
    return health_service.get_health_summary(db, today)


@router.get("/logs", response_model=list[HealthLogRead])
def list_health_logs(
    db: Session = Depends(get_db),
    start_date: Annotated[date | None, Query()] = None,
    end_date: Annotated[date | None, Query()] = None,
    limit: Annotated[int, Query(ge=1, le=365)] = 30,
):
    """List daily sleep and biometric logs ordered newest first."""
    return health_service.list_health_logs(
        db,
        start_date=start_date,
        end_date=end_date,
        limit=limit,
    )


@router.get("/logs/{log_date}", response_model=HealthLogRead)
def read_health_log(log_date: date, db: Session = Depends(get_db)):
    """Fetch a single daily health log by calendar date."""
    log = health_service.get_health_log_by_date(db, log_date)
    if log is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Health log for {log_date} not found",
        )
    return log


@router.put("/logs/{log_date}", response_model=HealthLogRead)
def upsert_health_log(
    log_date: date,
    payload: HealthLogUpsert,
    db: Session = Depends(get_db),
):
    """Create or update the daily sleep and biometric log for a calendar date."""
    return health_service.upsert_health_log(db, log_date, payload)


@router.delete("/logs/{log_date}", status_code=status.HTTP_204_NO_CONTENT)
def delete_health_log(log_date: date, db: Session = Depends(get_db)):
    """Delete a daily health log by calendar date."""
    log = health_service.get_health_log_by_date(db, log_date)
    if log is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Health log for {log_date} not found",
        )
    health_service.delete_health_log(db, log)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/workouts", response_model=list[WorkoutRead])
def list_workouts(
    db: Session = Depends(get_db),
    workout_type: Annotated[WorkoutType | None, Query()] = None,
    start_date: Annotated[date | None, Query()] = None,
    end_date: Annotated[date | None, Query()] = None,
    limit: Annotated[int, Query(ge=1, le=500)] = 100,
):
    """List logged workouts ordered newest first."""
    return health_service.list_workouts(
        db,
        workout_type=workout_type,
        start_date=start_date,
        end_date=end_date,
        limit=limit,
    )


@router.post("/workouts", response_model=WorkoutRead, status_code=status.HTTP_201_CREATED)
def create_workout(payload: WorkoutCreate, db: Session = Depends(get_db)):
    """Log a new workout session."""
    return health_service.create_workout(db, payload)


@router.patch("/workouts/{workout_id}", response_model=WorkoutRead)
def update_workout(
    workout_id: int,
    payload: WorkoutUpdate,
    db: Session = Depends(get_db),
):
    """Update a logged workout session."""
    workout = health_service.get_workout(db, workout_id)
    if workout is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Workout {workout_id} not found",
        )
    return health_service.update_workout(db, workout, payload)


@router.delete("/workouts/{workout_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_workout(workout_id: int, db: Session = Depends(get_db)):
    """Permanently delete a logged workout session."""
    workout = health_service.get_workout(db, workout_id)
    if workout is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Workout {workout_id} not found",
        )
    health_service.delete_workout(db, workout)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
