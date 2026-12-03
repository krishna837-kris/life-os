from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.daily_checkin import DailyCheckin
from app.schemas.daily import DailyCheckinRead, DailyCheckinUpsert
from app.services.settings_service import get_or_create_settings


def resolve_today_date(db: Session) -> date:
    """Resolve today's calendar date using the configured workspace timezone."""
    settings = get_or_create_settings(db)
    try:
        tz = ZoneInfo(settings.timezone)
    except ZoneInfoNotFoundError:
        tz = timezone.utc
    return datetime.now(tz).date()


def get_checkin_for_date(db: Session, target_date: date) -> DailyCheckinRead:
    """Return the daily check-in for target_date, or an empty unsaved template."""
    record = db.scalars(
        select(DailyCheckin).where(DailyCheckin.checkin_date == target_date)
    ).first()
    if record is None:
        return DailyCheckinRead(checkin_date=target_date)
    return DailyCheckinRead.model_validate(record)


def upsert_checkin_for_date(
    db: Session, target_date: date, payload: DailyCheckinUpsert
) -> DailyCheckin:
    """Create or update the daily check-in record for target_date."""
    record = db.scalars(
        select(DailyCheckin).where(DailyCheckin.checkin_date == target_date)
    ).first()
    if record is None:
        record = DailyCheckin(checkin_date=target_date)

    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        if isinstance(value, str):
            cleaned = value.strip()
            value = cleaned or None
        setattr(record, field, value)

    db.add(record)
    db.commit()
    db.refresh(record)
    return record


def list_recent_checkins(db: Session, limit: int = 7) -> list[DailyCheckin]:
    """Return the most recent daily check-in records in descending date order."""
    return list(
        db.scalars(
            select(DailyCheckin)
            .order_by(DailyCheckin.checkin_date.desc())
            .limit(limit)
        ).all()
    )


def count_recent_checkins(db: Session, today: date, days: int = 7) -> int:
    """Count check-ins recorded within the trailing window ending on today."""
    start_date = today - timedelta(days=days - 1)
    count = db.scalar(
        select(func.count(DailyCheckin.id)).where(
            DailyCheckin.checkin_date >= start_date,
            DailyCheckin.checkin_date <= today,
        )
    )
    return int(count or 0)
