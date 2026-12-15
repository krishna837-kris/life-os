from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.inbox import (
    InboxCategory,
    InboxItemCreate,
    InboxItemRead,
    InboxItemUpdate,
    InboxPromoteResponse,
    InboxPromoteToTask,
)
from app.services import inbox_service
from app.services.task_service import ProjectNotFoundError

router = APIRouter(prefix="/inbox", tags=["Quick Inbox"])


@router.get("", response_model=list[InboxItemRead])
def list_items(
    db: Session = Depends(get_db),
    category: Annotated[InboxCategory | None, Query()] = None,
    archived: Annotated[bool, Query()] = False,
    search: Annotated[str | None, Query()] = None,
    limit: Annotated[int, Query(ge=1, le=200)] = 100,
):
    """List quick-capture inbox items with optional category, archive, and text filters."""
    return inbox_service.list_inbox_items(
        db,
        category=category,
        archived=archived,
        search=search,
        limit=limit,
    )


@router.post("", response_model=InboxItemRead, status_code=status.HTTP_201_CREATED)
def create_item(payload: InboxItemCreate, db: Session = Depends(get_db)):
    """Create a new quick-capture inbox item."""
    return inbox_service.create_inbox_item(db, payload)


@router.patch("/{item_id}", response_model=InboxItemRead)
def update_item(
    item_id: int,
    payload: InboxItemUpdate,
    db: Session = Depends(get_db),
):
    """Update an existing inbox item's content, category, pin, completion, or archive state."""
    item = inbox_service.get_inbox_item(db, item_id)
    if item is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Inbox item {item_id} not found",
        )
    return inbox_service.update_inbox_item(db, item, payload)


@router.post("/{item_id}/promote", response_model=InboxPromoteResponse)
def promote_item_to_task(
    item_id: int,
    payload: InboxPromoteToTask | None = None,
    db: Session = Depends(get_db),
):
    """Promote an inbox item into a structured Task and optionally archive the inbox entry."""
    item = inbox_service.get_inbox_item(db, item_id)
    if item is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Inbox item {item_id} not found",
        )
    try:
        task, updated_item = inbox_service.promote_inbox_item_to_task(
            db, item, payload or InboxPromoteToTask()
        )
    except ProjectNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc
    return InboxPromoteResponse(task=task, inbox_item=updated_item)


@router.delete("/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_item(item_id: int, db: Session = Depends(get_db)):
    """Delete an inbox item permanently."""
    item = inbox_service.get_inbox_item(db, item_id)
    if item is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Inbox item {item_id} not found",
        )
    inbox_service.delete_inbox_item(db, item)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
