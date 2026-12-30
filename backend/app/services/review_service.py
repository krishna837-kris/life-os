import calendar
from collections import Counter
from datetime import date, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models.daily_checkin import DailyCheckin
from app.models.goal import Goal
from app.models.goal_milestone import GoalMilestone
from app.models.habit import Habit
from app.models.health_log import HealthLog
from app.models.journal_entry import JournalEntry
from app.models.review import Review
from app.models.task import Task
from app.models.workout import Workout
from app.schemas.dashboard import ReviewMetrics
from app.schemas.review import ReviewRead, ReviewSnapshot, ReviewUpdate


def _in_date_range(value: date | datetime | None, start: date, end: date) -> bool:
    if value is None:
        return False
    day = value.date() if isinstance(value, datetime) else value
    return start <= day <= end


def _avg(values: list[float | int], decimals: int = 1) -> float | None:
    if not values:
        return None
    return round(sum(values) / len(values), decimals)


def resolve_period_bounds(period_type: str, reference_date: date) -> tuple[date, date]:
    """Return inclusive (period_start, period_end) for the week or month containing reference_date."""
    if period_type == "monthly":
        last_day = calendar.monthrange(reference_date.year, reference_date.month)[1]
        return (
            date(reference_date.year, reference_date.month, 1),
            date(reference_date.year, reference_date.month, last_day),
        )
    # Default: weekly (Monday–Sunday)
    start = reference_date - timedelta(days=reference_date.weekday())
    return start, start + timedelta(days=6)


def default_review_title(period_type: str, period_start: date, period_end: date) -> str:
    """Generate a readable title for a weekly or monthly review."""
    if period_type == "monthly":
        return f"Monthly Review · {period_start.strftime('%B %Y')}"
    iso_year, iso_week, _ = period_start.isocalendar()
    return (
        f"Weekly Review · {iso_year} W{iso_week:02d} "
        f"({period_start.strftime('%b %d')}–{period_end.strftime('%b %d')})"
    )


def compute_period_snapshot(
    db: Session, period_start: date, period_end: date
) -> ReviewSnapshot:
    """Aggregate live metrics across all LifeOS modules for [period_start, period_end]."""
    days_in_period = (period_end - period_start).days + 1

    # 1. Daily check-ins
    checkins = list(
        db.scalars(
            select(DailyCheckin).where(
                DailyCheckin.checkin_date >= period_start,
                DailyCheckin.checkin_date <= period_end,
            )
        ).all()
    )
    checkin_energies = [c.energy_level for c in checkins if c.energy_level is not None]
    priorities_completed = sum(1 for c in checkins if c.priority_completed)

    # 2. Tasks
    all_tasks = list(db.scalars(select(Task)).all())
    tasks_completed = sum(
        1 for t in all_tasks if _in_date_range(t.completed_at, period_start, period_end)
    )
    tasks_created = sum(
        1 for t in all_tasks if _in_date_range(t.created_at, period_start, period_end)
    )
    tasks_open_due = sum(
        1
        for t in all_tasks
        if t.status != "done" and _in_date_range(t.due_date, period_start, period_end)
    )

    # 3. Habits
    active_habits = list(
        db.scalars(
            select(Habit)
            .options(selectinload(Habit.logs))
            .where(Habit.is_archived.is_(False))
        ).all()
    )
    habit_checkins_total = 0
    expected_total = 0
    for h in active_habits:
        habit_checkins_total += sum(
            1 for log in h.logs if period_start <= log.log_date <= period_end
        )
        if h.cadence == "weekly":
            expected_total += max(1, round((h.target_per_week * days_in_period) / 7))
        else:
            expected_total += days_in_period
    habit_rate = (
        min(100, round((habit_checkins_total / expected_total) * 100))
        if expected_total > 0
        else 0
    )

    # 4. Goals & milestones
    goals = list(
        db.scalars(select(Goal).where(Goal.is_archived.is_(False))).all()
    )
    active_goals = [g for g in goals if g.status != "completed"]
    goals_completed = sum(
        1 for g in goals if _in_date_range(g.completed_at, period_start, period_end)
    )
    avg_goal_progress = (
        round(sum(g.progress for g in active_goals) / len(active_goals))
        if active_goals
        else 0
    )
    milestones = list(
        db.scalars(
            select(GoalMilestone).where(GoalMilestone.is_completed.is_(True))
        ).all()
    )
    milestones_completed = sum(
        1
        for m in milestones
        if _in_date_range(m.completed_at, period_start, period_end)
    )

    # 5. Journal & notes
    entries = list(
        db.scalars(
            select(JournalEntry).where(
                JournalEntry.is_archived.is_(False),
                JournalEntry.entry_date >= period_start,
                JournalEntry.entry_date <= period_end,
            )
        ).all()
    )
    journal_words_total = sum(len((e.content or "").split()) for e in entries)
    tag_counter: Counter[str] = Counter()
    for e in entries:
        for tag in e.tags or []:
            tag_counter[str(tag).lower()] += 1
    top_tags = [tag for tag, _ in tag_counter.most_common(5)]

    # 6. Health & fitness
    workouts = list(
        db.scalars(
            select(Workout).where(
                Workout.workout_date >= period_start,
                Workout.workout_date <= period_end,
            )
        ).all()
    )
    health_logs = list(
        db.scalars(
            select(HealthLog).where(
                HealthLog.log_date >= period_start,
                HealthLog.log_date <= period_end,
            )
        ).all()
    )
    sleep_vals = [l.sleep_hours for l in health_logs if l.sleep_hours is not None]
    steps_vals = [l.steps for l in health_logs if l.steps is not None]
    energy_vals = [l.energy_rating for l in health_logs if l.energy_rating is not None]
    avg_steps_raw = _avg(steps_vals, decimals=0)

    return ReviewSnapshot(
        period_start=period_start,
        period_end=period_end,
        days_in_period=days_in_period,
        checkins_completed=len(checkins),
        priorities_completed=priorities_completed,
        avg_checkin_energy=_avg(checkin_energies, decimals=1),
        tasks_completed=tasks_completed,
        tasks_created=tasks_created,
        tasks_open_due=tasks_open_due,
        active_habits_count=len(active_habits),
        habit_checkins_total=habit_checkins_total,
        habit_completion_rate=habit_rate,
        goals_active=len(active_goals),
        goals_completed=goals_completed,
        milestones_completed=milestones_completed,
        avg_goal_progress_pct=avg_goal_progress,
        journal_entries_count=len(entries),
        journal_words_total=journal_words_total,
        top_journal_tags=top_tags,
        workouts_count=len(workouts),
        workout_minutes_total=sum(w.duration_minutes for w in workouts),
        avg_sleep_hours=_avg(sleep_vals, decimals=1),
        avg_steps=int(avg_steps_raw) if avg_steps_raw is not None else None,
        avg_health_energy=_avg(energy_vals, decimals=1),
    )


def serialize_review(db: Session, review: Review) -> ReviewRead:
    """Serialize a Review row, computing a fresh live snapshot when missing."""
    if review.snapshot:
        snapshot = ReviewSnapshot.model_validate(review.snapshot)
    else:
        snapshot = compute_period_snapshot(db, review.period_start, review.period_end)

    return ReviewRead(
        id=review.id,
        period_type=review.period_type,
        period_start=review.period_start,
        period_end=review.period_end,
        title=review.title,
        status=review.status,
        overall_rating=review.overall_rating,
        highlights=review.highlights,
        challenges=review.challenges,
        lessons_learned=review.lessons_learned,
        next_focus=review.next_focus,
        snapshot=snapshot,
        created_at=review.created_at,
        updated_at=review.updated_at,
    )


def list_reviews(
    db: Session,
    *,
    period_type: str | None = None,
    status: str | None = None,
    limit: int = 50,
) -> list[Review]:
    """List reviews ordered by newest period first."""
    stmt = (
        select(Review)
        .order_by(Review.period_start.desc(), Review.id.desc())
        .limit(limit)
    )
    if period_type:
        stmt = stmt.where(Review.period_type == period_type)
    if status:
        stmt = stmt.where(Review.status == status)
    return list(db.scalars(stmt).all())


def get_review(db: Session, review_id: int) -> Review | None:
    """Fetch a single Review by id."""
    return db.get(Review, review_id)


def get_or_generate_review(
    db: Session, *, period_type: str, reference_date: date
) -> Review:
    """Return existing review for the period or create a new draft with a fresh snapshot."""
    period_start, period_end = resolve_period_bounds(period_type, reference_date)
    existing = db.scalars(
        select(Review).where(
            Review.period_type == period_type,
            Review.period_start == period_start,
        )
    ).first()
    snapshot = compute_period_snapshot(db, period_start, period_end)

    if existing is not None:
        if existing.status == "draft":
            existing.snapshot = snapshot.model_dump(mode="json")
            db.add(existing)
            db.commit()
            db.refresh(existing)
        return existing

    review = Review(
        period_type=period_type,
        period_start=period_start,
        period_end=period_end,
        title=default_review_title(period_type, period_start, period_end),
        status="draft",
        snapshot=snapshot.model_dump(mode="json"),
    )
    db.add(review)
    db.commit()
    db.refresh(review)
    return review


def update_review(db: Session, review: Review, payload: ReviewUpdate) -> Review:
    """Apply partial updates to a review; optionally refresh its roll-up snapshot."""
    updates = payload.model_dump(exclude_unset=True)
    refresh_snapshot = updates.pop("refresh_snapshot", False)

    for field, value in updates.items():
        setattr(review, field, value)

    if refresh_snapshot or (review.status == "completed" and review.snapshot is None):
        snap = compute_period_snapshot(db, review.period_start, review.period_end)
        review.snapshot = snap.model_dump(mode="json")

    db.add(review)
    db.commit()
    db.refresh(review)
    return review


def delete_review(db: Session, review: Review) -> None:
    """Permanently delete a review record."""
    db.delete(review)
    db.commit()


def get_review_metrics(db: Session) -> ReviewMetrics:
    """Aggregate summary counts for the LifeOS Dashboard."""
    reviews = list(db.scalars(select(Review)).all())
    completed = sum(1 for r in reviews if r.status == "completed")
    drafts = len(reviews) - completed
    latest_date = max((r.period_end for r in reviews), default=None)
    return ReviewMetrics(
        total_reviews=len(reviews),
        completed_reviews=completed,
        draft_reviews=drafts,
        latest_period_end=latest_date,
    )
