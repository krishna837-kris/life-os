from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.settings import WorkspaceSettingsRead, WorkspaceSettingsUpdate
from app.services import settings_service

router = APIRouter(prefix="/settings", tags=["Workspace Settings"])


@router.get("", response_model=WorkspaceSettingsRead)
def read_settings(db: Session = Depends(get_db)):
    """Fetch the current workspace settings, initializing defaults on first access."""
    return settings_service.get_or_create_settings(db)


@router.patch("", response_model=WorkspaceSettingsRead)
def patch_settings(payload: WorkspaceSettingsUpdate, db: Session = Depends(get_db)):
    """Update one or more workspace preference fields."""
    return settings_service.update_settings(db, payload)
