from datetime import date, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.health_log import HealthLog
from app.models.workout import Workout
from app.schemas.dashboard import HealthMetrics
from app.schemas.health import (
    HealthLogUpsert,
    HealthSummary,
    WorkoutCreate,
    WorkoutUpdate,
)


def _week_start(day: date) -> date:
    """Return the Monday starting the calendar week containing day."""
    return day - timedelta(days=day.weekday())


def _avg(values: list[float | int], decimals: int = 1) -> float | None:
    if not values:
        return None
    return round(sum(values) / len(values), decimals)


# --- Workouts CRUD ---


def list_workouts(
    db: Session,
    *,
    workout_type: str | None = None,
    start_date: date | None = None,
    end_date: date | None = None,
    limit: int = 100,
) -> list[Workout]:
    """List workouts ordered newest first with optional type and date-range filters."""
    stmt = (
        select(Workout)
        .order_by(Workout.workout_date.desc(), Workout.id.desc())
        .limit(limit)
    )
    if workout_type:
        stmt = stmt.where(Workout.workout_type == workout_type)
    if start_date is not None:
        stmt = stmt.where(Workout.workout_date >= start_date)
    if end_date is not None:
        stmt = stmt.where(Workout.workout_date <= end_date)
    return list(db.scalars(stmt).all())


def get_workout(db: Session, workout_id: int) -> Workout | None:
    """Fetch a single Workout by id."""
    return db.get(Workout, workout_id)


def create_workout(db: Session, payload: WorkoutCreate) -> Workout:
    """Persist a new workout session."""
    notes = payload.notes.strip() if payload.notes else None
    workout = Workout(
        workout_date=payload.workout_date,
        title=payload.title,
        workout_type=payload.workout_type,
        duration_minutes=payload.duration_minutes,
        intensity=payload.intensity,
        calories_burned=payload.calories_burned,
        notes=notes or None,
    )
    db.add(workout)
    db.commit()
    db.refresh(workout)
    return workout


def update_workout(db: Session, workout: Workout, payload: WorkoutUpdate) -> Workout:
    """Apply partial updates to an existing workout."""
    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        if field == "notes" and isinstance(value, str):
            value = value.strip() or None
        setattr(workout, field, value)
    db.add(workout)
    db.commit()
    db.refresh(workout)
    return workout


def delete_workout(db: Session, workout: Workout) -> None:
    """Permanently delete a workout session."""
    db.delete(workout)
    db.commit()


# --- Daily Health Logs CRUD ---


def list_health_logs(
    db: Session,
    *,
    start_date: date | None = None,
    end_date: date | None = None,
    limit: int = 30,
) -> list[HealthLog]:
    """List daily health logs ordered newest first."""
    stmt = select(HealthLog).order_by(HealthLog.log_date.desc()).limit(limit)
    if start_date is not None:
        stmt = stmt.where(HealthLog.log_date >= start_date)
    if end_date is not None:
        stmt = stmt.where(HealthLog.log_date <= end_date)
    return list(db.scalars(stmt).all())


def get_health_log_by_date(db: Session, log_date: date) -> HealthLog | None:
    """Fetch a daily health log for a specific calendar date."""
    return db.scalars(select(HealthLog).where(HealthLog.log_date == log_date)).first()


def upsert_health_log(
    db: Session, log_date: date, payload: HealthLogUpsert
) -> HealthLog:
    """Create or update the daily health log for log_date."""
    log = get_health_log_by_date(db, log_date)
    notes = payload.notes.strip() if payload.notes is not None else None
    if log is None:
        log = HealthLog(
            log_date=log_date,
            sleep_hours=payload.sleep_hours,
            sleep_quality=payload.sleep_quality,
            steps=payload.steps,
            water_ml=payload.water_ml,
            weight_kg=payload.weight_kg,
            resting_hr=payload.resting_hr,
            energy_rating=payload.energy_rating,
            notes=notes or None,
        )
    else:
        updates = payload.model_dump(exclude_unset=True)
        for field, value in updates.items():
            if field == "notes" and isinstance(value, str):
                value = value.strip() or None
            setattr(log, field, value)
    db.add(log)
    db.commit()
    db.refresh(log)
    return log


def delete_health_log(db: Session, log: HealthLog) -> None:
    """Permanently delete a daily health log."""
    db.delete(log)
    db.commit()


# --- Summaries & Dashboard Metrics ---


def get_health_summary(db: Session, reference_date: date) -> HealthSummary:
    """Compute rolling 7-day, current-week, and 30-day Health & Fitness metrics."""
    week_start = _week_start(reference_date)
    seven_start = reference_date - timedelta(days=6)
    thirty_start = reference_date - timedelta(days=29)

    workouts_30 = list(
        db.scalars(
            select(Workout).where(
                Workout.workout_date >= min(week_start, thirty_start),
                Workout.workout_date <= reference_date,
            )
        ).all()
    )
    week_workouts = [w for w in workouts_30 if week_start <= w.workout_date <= reference_date]
    thirty_workouts = [w for w in workouts_30 if thirty_start <= w.workout_date <= reference_date]

    logs_7 = list(
        db.scalars(
            select(HealthLog).where(
                HealthLog.log_date >= seven_start,
                HealthLog.log_date <= reference_date,
            )
        ).all()
    )
    sleep_vals = [l.sleep_hours for l in logs_7 if l.sleep_hours is not None]
    steps_vals = [l.steps for l in logs_7 if l.steps is not None]
    energy_vals = [l.energy_rating for l in logs_7 if l.energy_rating is not None]

    latest_weight_row = db.scalars(
        select(HealthLog)
        .where(HealthLog.weight_kg.is_not(None), HealthLog.log_date <= reference_date)
        .order_by(HealthLog.log_date.desc())
        .limit(1)
    ).first()
    latest_hr_row = db.scalars(
        select(HealthLog)
        .where(HealthLog.resting_hr.is_not(None), HealthLog.log_date <= reference_date)
        .order_by(HealthLog.log_date.desc())
        .limit(1)
    ).first()

    avg_steps_raw = _avg(steps_vals, decimals=0)
    today_log = any(l.log_date == reference_date for l in logs_7)

    return HealthSummary(
        reference_date=reference_date,
        workouts_this_week=len(week_workouts),
        workout_minutes_this_week=sum(w.duration_minutes for w in week_workouts),
        workouts_last_30_days=len(thirty_workouts),
        avg_sleep_hours_7d=_avg(sleep_vals, decimals=1),
        avg_steps_7d=int(avg_steps_raw) if avg_steps_raw is not None else None,
        avg_energy_7d=_avg(energy_vals, decimals=1),
        latest_weight_kg=latest_weight_row.weight_kg if latest_weight_row else None,
        latest_resting_hr=latest_hr_row.resting_hr if latest_hr_row else None,
        today_log_exists=today_log,
    )


def get_health_metrics(db: Session, reference_date: date) -> HealthMetrics:
    """Compact Health & Fitness snapshot for the LifeOS Dashboard."""
    summary = get_health_summary(db, reference_date)
    return HealthMetrics(
        workouts_this_week=summary.workouts_this_week,
        workout_minutes_this_week=summary.workout_minutes_this_week,
        avg_sleep_hours_7d=summary.avg_sleep_hours_7d,
        avg_steps_7d=summary.avg_steps_7d,
        latest_weight_kg=summary.latest_weight_kg,
    )
