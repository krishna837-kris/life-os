from collections import Counter
from datetime import date, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models.goal import Goal
from app.models.habit import Habit
from app.models.habit_log import HabitLog
from app.schemas.dashboard import HabitMetrics
from app.schemas.habit import HabitCreate, HabitDayEntry, HabitGoalRef, HabitRead, HabitUpdate


class GoalNotFoundError(LookupError):
    """Raised when a referenced goal_id does not exist."""


def _week_start(day: date) -> date:
    """Return the Monday starting the calendar week containing day."""
    return day - timedelta(days=day.weekday())


def _compute_daily_streaks(logged_dates: set[date], today: date) -> tuple[int, int]:
    """Compute (current_streak, best_streak) in days for a daily habit."""
    relevant = sorted(d for d in logged_dates if d <= today)
    if not relevant:
        return 0, 0

    best = 0
    run = 0
    prev: date | None = None
    for d in relevant:
        if prev is not None and d == prev + timedelta(days=1):
            run += 1
        else:
            run = 1
        if run > best:
            best = run
        prev = d

    cursor = today if today in logged_dates else today - timedelta(days=1)
    current = 0
    while cursor in logged_dates:
        current += 1
        cursor -= timedelta(days=1)

    return current, best


def _compute_weekly_streaks(
    logged_dates: set[date], today: date, target_per_week: int
) -> tuple[int, int]:
    """Compute (current_streak, best_streak) in weeks meeting target_per_week."""
    week_counts = Counter(_week_start(d) for d in logged_dates if d <= today)
    qualifying = sorted(w for w, count in week_counts.items() if count >= target_per_week)
    if not qualifying:
        return 0, 0

    qualifying_set = set(qualifying)
    best = 0
    run = 0
    prev: date | None = None
    for w in qualifying:
        if prev is not None and w == prev + timedelta(days=7):
            run += 1
        else:
            run = 1
        if run > best:
            best = run
        prev = w

    this_week = _week_start(today)
    last_week = this_week - timedelta(days=7)
    cursor = this_week if this_week in qualifying_set else last_week
    current = 0
    while cursor in qualifying_set:
        current += 1
        cursor -= timedelta(days=7)

    return current, best


def serialize_habit(
    habit: Habit, today: date, history_days: int = 14
) -> HabitRead:
    """Convert a Habit ORM instance (with preloaded logs) into HabitRead."""
    logged_dates = {log.log_date for log in habit.logs}
    if habit.cadence == "weekly":
        current_streak, best_streak = _compute_weekly_streaks(
            logged_dates, today, habit.target_per_week
        )
    else:
        current_streak, best_streak = _compute_daily_streaks(logged_dates, today)

    thirty_start = today - timedelta(days=29)
    completions_30 = sum(1 for d in logged_dates if thirty_start <= d <= today)

    week_start = _week_start(today)
    weekly_completions = sum(1 for d in logged_dates if week_start <= d <= today)

    history_start = today - timedelta(days=history_days - 1)
    recent_days = [
        HabitDayEntry(
            log_date=history_start + timedelta(days=offset),
            completed=(history_start + timedelta(days=offset)) in logged_dates,
        )
        for offset in range(history_days)
    ]

    return HabitRead(
        id=habit.id,
        name=habit.name,
        description=habit.description,
        cadence=habit.cadence,
        target_per_week=habit.target_per_week,
        color=habit.color,
        goal_id=habit.goal_id,
        goal=HabitGoalRef.model_validate(habit.goal) if habit.goal else None,
        is_archived=habit.is_archived,
        completed_today=today in logged_dates,
        current_streak=current_streak,
        best_streak=best_streak,
        completions_last_30_days=completions_30,
        weekly_completions=weekly_completions,
        recent_days=recent_days,
        created_at=habit.created_at,
        updated_at=habit.updated_at,
    )


def list_habits(
    db: Session,
    *,
    include_archived: bool = False,
    goal_id: int | None = None,
    today: date | None = None,
    history_days: int = 14,
) -> list[HabitRead]:
    """List habits with computed streaks and recent check-in history."""
    ref_today = today or date.today()
    stmt = (
        select(Habit)
        .options(selectinload(Habit.logs), selectinload(Habit.goal))
        .order_by(Habit.is_archived.asc(), Habit.created_at.asc())
    )
    if not include_archived:
        stmt = stmt.where(Habit.is_archived.is_(False))
    if goal_id is not None:
        stmt = stmt.where(Habit.goal_id == goal_id)

    habits = list(db.scalars(stmt).all())
    return [serialize_habit(h, ref_today, history_days=history_days) for h in habits]


def get_habit(db: Session, habit_id: int) -> Habit | None:
    """Fetch a single Habit ORM row with preloaded logs and goal."""
    return db.scalars(
        select(Habit)
        .options(selectinload(Habit.logs), selectinload(Habit.goal))
        .where(Habit.id == habit_id)
    ).first()


def create_habit(db: Session, payload: HabitCreate) -> Habit:
    """Create and persist a new habit."""
    if payload.goal_id is not None and db.get(Goal, payload.goal_id) is None:
        raise GoalNotFoundError(f"Goal {payload.goal_id} not found")

    description = payload.description.strip() if payload.description else None
    target = 7 if payload.cadence == "daily" else payload.target_per_week
    habit = Habit(
        name=payload.name,
        description=description or None,
        cadence=payload.cadence,
        target_per_week=target,
        color=payload.color,
        goal_id=payload.goal_id,
    )
    db.add(habit)
    db.commit()
    return get_habit(db, habit.id)  # type: ignore[return-value]


def update_habit(db: Session, habit: Habit, payload: HabitUpdate) -> Habit:
    """Apply partial updates to an existing habit."""
    updates = payload.model_dump(exclude_unset=True)
    if "goal_id" in updates and updates["goal_id"] is not None:
        if db.get(Goal, updates["goal_id"]) is None:
            raise GoalNotFoundError(f"Goal {updates['goal_id']} not found")

    for field, value in updates.items():
        if field == "description" and isinstance(value, str):
            value = value.strip() or None
        setattr(habit, field, value)

    if habit.cadence == "daily" and "cadence" in updates and "target_per_week" not in updates:
        habit.target_per_week = 7

    db.add(habit)
    db.commit()
    return get_habit(db, habit.id)  # type: ignore[return-value]


def delete_habit(db: Session, habit: Habit) -> None:
    """Permanently delete a habit and its completion logs."""
    db.delete(habit)
    db.commit()


def toggle_habit_log(
    db: Session,
    habit: Habit,
    *,
    log_date: date,
    completed: bool | None = None,
    note: str | None = None,
) -> Habit:
    """Create or remove a HabitLog for (habit.id, log_date) and return refreshed Habit."""
    existing = db.scalars(
        select(HabitLog).where(
            HabitLog.habit_id == habit.id,
            HabitLog.log_date == log_date,
        )
    ).first()

    should_complete = (existing is None) if completed is None else completed

    if should_complete and existing is None:
        cleaned_note = note.strip() if note else None
        db.add(
            HabitLog(
                habit_id=habit.id,
                log_date=log_date,
                note=cleaned_note or None,
            )
        )
        db.commit()
    elif should_complete and existing is not None and note is not None:
        existing.note = note.strip() or None
        db.add(existing)
        db.commit()
    elif not should_complete and existing is not None:
        db.delete(existing)
        db.commit()

    return get_habit(db, habit.id)  # type: ignore[return-value]


def get_habit_metrics(habits: list[HabitRead]) -> HabitMetrics:
    """Compute today's completion summary across active habits."""
    active_count = len(habits)
    completed_today = sum(1 for h in habits if h.completed_today)
    rate = round((completed_today / active_count) * 100) if active_count > 0 else 0
    best_active_streak = max((h.current_streak for h in habits), default=0)
    return HabitMetrics(
        active_habits=active_count,
        completed_today=completed_today,
        completion_rate_today=rate,
        best_active_streak=best_active_streak,
    )
