from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.daily import DailyCheckinRead, DailyCheckinUpsert
from app.services import daily_service

router = APIRouter(prefix="/daily", tags=["Daily Check-in"])


@router.get("/today", response_model=DailyCheckinRead)
def read_today_checkin(
    db: Session = Depends(get_db),
    target_date: Annotated[date | None, Query()] = None,
):
    """Fetch today's check-in (or an empty template if not yet saved)."""
    resolved = target_date or daily_service.resolve_today_date(db)
    return daily_service.get_checkin_for_date(db, resolved)


@router.put("/today", response_model=DailyCheckinRead)
def upsert_today_checkin(
    payload: DailyCheckinUpsert,
    db: Session = Depends(get_db),
    target_date: Annotated[date | None, Query()] = None,
):
    """Create or update today's priority, energy, mood, and reflection."""
    resolved = target_date or daily_service.resolve_today_date(db)
    return daily_service.upsert_checkin_for_date(db, resolved, payload)


@router.get("/recent", response_model=list[DailyCheckinRead])
def read_recent_checkins(
    db: Session = Depends(get_db),
    limit: Annotated[int, Query(ge=1, le=30)] = 7,
):
    """List recent daily check-ins in reverse chronological order."""
    return daily_service.list_recent_checkins(db, limit=limit)
