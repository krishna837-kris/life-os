from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.workspace_settings import WorkspaceSettings
from app.schemas.settings import WorkspaceSettingsUpdate


def get_or_create_settings(db: Session) -> WorkspaceSettings:
    """Return the singleton workspace settings row, creating defaults if none exists."""
    settings = db.scalars(select(WorkspaceSettings).order_by(WorkspaceSettings.id)).first()
    if settings is None:
        settings = WorkspaceSettings()
        db.add(settings)
        db.commit()
        db.refresh(settings)
    return settings


def update_settings(db: Session, payload: WorkspaceSettingsUpdate) -> WorkspaceSettings:
    """Apply partial updates to workspace settings and persist them."""
    settings = get_or_create_settings(db)
    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        if isinstance(value, str):
            value = value.strip()
        setattr(settings, field, value)
    db.add(settings)
    db.commit()
    db.refresh(settings)
    return settings
