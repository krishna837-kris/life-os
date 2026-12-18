from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.journal import (
    JournalCarryOverRequest,
    JournalEntryCreate,
    JournalEntryRead,
    JournalEntryType,
    JournalEntryUpdate,
    JournalTagSummary,
)
from app.services import journal_service
from app.services.journal_service import CheckinNotFoundError, EmptyCheckinError

router = APIRouter(prefix="/journal", tags=["Journal"])


@router.get("", response_model=list[JournalEntryRead])
def list_journal_entries(
    db: Session = Depends(get_db),
    entry_type: Annotated[
        Literal["all", JournalEntryType] | None, Query()
    ] = None,
    tag: Annotated[str | None, Query()] = None,
    include_archived: Annotated[bool, Query()] = False,
    archived_only: Annotated[bool, Query()] = False,
    pinned_only: Annotated[bool, Query()] = False,
    search: Annotated[str | None, Query()] = None,
):
    """List journal entries and notes filtered by type, tag, archive, pin, or search text."""
    return journal_service.list_journal_entries(
        db,
        entry_type=entry_type,
        tag=tag,
        include_archived=include_archived,
        archived_only=archived_only,
        pinned_only=pinned_only,
        search=search,
    )


@router.get("/tags", response_model=list[JournalTagSummary])
def list_journal_tags(
    db: Session = Depends(get_db),
    include_archived: Annotated[bool, Query()] = False,
):
    """Return distinct tags and counts across journal entries."""
    return journal_service.list_journal_tags(db, include_archived=include_archived)


@router.post("", response_model=JournalEntryRead, status_code=status.HTTP_201_CREATED)
def create_journal_entry(
    payload: JournalEntryCreate,
    db: Session = Depends(get_db),
):
    """Create a new Markdown-friendly journal entry or note."""
    entry = journal_service.create_journal_entry(db, payload)
    return journal_service.serialize_journal_entry(entry)


@router.post("/carry-over", response_model=JournalEntryRead)
def carry_over_checkin(
    payload: JournalCarryOverRequest | None = None,
    db: Session = Depends(get_db),
):
    """Carry over a Daily Check-in reflection into a structured Journal entry."""
    req = payload or JournalCarryOverRequest()
    try:
        entry = journal_service.carry_over_checkin_to_journal(
            db,
            target_date=req.target_date,
            title=req.title,
        )
    except CheckinNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc
    except EmptyCheckinError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc
    return journal_service.serialize_journal_entry(entry)


@router.get("/{entry_id}", response_model=JournalEntryRead)
def get_journal_entry(entry_id: int, db: Session = Depends(get_db)):
    """Retrieve a single journal entry by ID."""
    entry = journal_service.get_journal_entry(db, entry_id)
    if entry is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Journal entry {entry_id} not found",
        )
    return journal_service.serialize_journal_entry(entry)


@router.patch("/{entry_id}", response_model=JournalEntryRead)
def update_journal_entry(
    entry_id: int,
    payload: JournalEntryUpdate,
    db: Session = Depends(get_db),
):
    """Update a journal entry's title, Markdown content, tags, pin, or archive state."""
    entry = journal_service.get_journal_entry(db, entry_id)
    if entry is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Journal entry {entry_id} not found",
        )
    updated = journal_service.update_journal_entry(db, entry, payload)
    return journal_service.serialize_journal_entry(updated)


@router.delete("/{entry_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_journal_entry(entry_id: int, db: Session = Depends(get_db)):
    """Permanently delete a journal entry."""
    entry = journal_service.get_journal_entry(db, entry_id)
    if entry is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Journal entry {entry_id} not found",
        )
    journal_service.delete_journal_entry(db, entry)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
