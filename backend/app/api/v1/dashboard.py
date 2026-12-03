from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.dashboard import DashboardOverview
from app.services import dashboard_service

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("", response_model=DashboardOverview)
def read_dashboard_overview(
    db: Session = Depends(get_db),
    target_date: Annotated[date | None, Query()] = None,
):
    """Return the aggregated dashboard overview for the LifeOS home screen."""
    return dashboard_service.get_dashboard_overview(db, target_date=target_date)
