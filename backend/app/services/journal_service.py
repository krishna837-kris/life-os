from collections import Counter
from datetime import date, timedelta
import re

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.daily_checkin import DailyCheckin
from app.models.journal_entry import JournalEntry
from app.schemas.dashboard import JournalMetrics
from app.schemas.journal import (
    JournalEntryCreate,
    JournalEntryRead,
    JournalEntryUpdate,
    JournalTagSummary,
)
from app.services.daily_service import resolve_today_date


class CheckinNotFoundError(LookupError):
    """Raised when no Daily Check-in exists for the requested carry-over date."""


class EmptyCheckinError(ValueError):
    """Raised when a Daily Check-in has no meaningful content to carry over."""


def _strip_markdown_for_excerpt(content: str, max_len: int = 180) -> str:
    """Produce a clean single-line plain-text excerpt from Markdown content."""
    if not content:
        return ""
    text = re.sub(r"```[\s\S]*?```", " ", content)
    text = re.sub(r"`([^`]*)`", r"\1", text)
    text = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", text)
    text = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", text)
    text = re.sub(r"^\s{0,3}(?:#{1,6}|[-*+>]+|\d+\.)\s+", "", text, flags=re.MULTILINE)
    text = re.sub(r"[*_~]+", "", text)
    collapsed = " ".join(text.split())
    if len(collapsed) <= max_len:
        return collapsed
    return collapsed[: max_len - 1].rstrip() + "…"


def serialize_journal_entry(entry: JournalEntry) -> JournalEntryRead:
    """Convert a JournalEntry ORM object into a JournalEntryRead with metadata."""
    content = entry.content or ""
    word_count = len(content.split()) if content.strip() else 0
    tags = list(entry.tags or [])
    return JournalEntryRead(
        id=entry.id,
        title=entry.title,
        content=content,
        entry_type=entry.entry_type,  # type: ignore[arg-type]
        entry_date=entry.entry_date,
        mood=entry.mood,
        tags=tags,
        is_pinned=entry.is_pinned,
        is_archived=entry.is_archived,
        source_checkin_date=entry.source_checkin_date,
        word_count=word_count,
        excerpt=_strip_markdown_for_excerpt(content),
        created_at=entry.created_at,
        updated_at=entry.updated_at,
    )


def list_journal_entries(
    db: Session,
    *,
    entry_type: str | None = None,
    tag: str | None = None,
    include_archived: bool = False,
    archived_only: bool = False,
    pinned_only: bool = False,
    search: str | None = None,
    limit: int = 200,
) -> list[JournalEntryRead]:
    """List journal entries with type, tag, archive, pin, and text search filtering."""
    stmt = select(JournalEntry)

    if archived_only:
        stmt = stmt.where(JournalEntry.is_archived.is_(True))
    elif not include_archived:
        stmt = stmt.where(JournalEntry.is_archived.is_(False))

    if entry_type and entry_type != "all":
        stmt = stmt.where(JournalEntry.entry_type == entry_type)

    if pinned_only:
        stmt = stmt.where(JournalEntry.is_pinned.is_(True))

    stmt = stmt.order_by(
        JournalEntry.is_pinned.desc(),
        JournalEntry.entry_date.desc(),
        JournalEntry.created_at.desc(),
    )

    entries = list(db.scalars(stmt).all())

    normalized_tag = tag.strip().lstrip("#").lower() if tag and tag.strip() else None
    query = search.strip().lower() if search and search.strip() else None

    filtered: list[JournalEntryRead] = []
    for entry in entries:
        entry_tags = [t.lower() for t in (entry.tags or [])]
        if normalized_tag and normalized_tag not in entry_tags:
            continue
        if query:
            haystack = "\n".join(
                [
                    entry.title or "",
                    entry.content or "",
                    entry.mood or "",
                    " ".join(entry_tags),
                ]
            ).lower()
            if query not in haystack:
                continue
        filtered.append(serialize_journal_entry(entry))
        if len(filtered) >= limit:
            break

    return filtered


def list_journal_tags(
    db: Session, *, include_archived: bool = False
) -> list[JournalTagSummary]:
    """Aggregate distinct tags and entry counts across journal entries."""
    stmt = select(JournalEntry)
    if not include_archived:
        stmt = stmt.where(JournalEntry.is_archived.is_(False))

    counter: Counter[str] = Counter()
    for entry in db.scalars(stmt).all():
        for tag in entry.tags or []:
            cleaned = tag.strip().lower()
            if cleaned:
                counter[cleaned] += 1

    return [
        JournalTagSummary(tag=tag, count=count)
        for tag, count in sorted(counter.items(), key=lambda pair: (-pair[1], pair[0]))
    ]


def get_journal_entry(db: Session, entry_id: int) -> JournalEntry | None:
    """Fetch a single journal entry by ID."""
    return db.get(JournalEntry, entry_id)


def create_journal_entry(db: Session, payload: JournalEntryCreate) -> JournalEntry:
    """Create and persist a new journal entry."""
    entry_date = payload.entry_date or resolve_today_date(db)
    entry = JournalEntry(
        title=payload.title,
        content=payload.content,
        entry_type=payload.entry_type,
        entry_date=entry_date,
        mood=payload.mood,
        tags=payload.tags,
        is_pinned=payload.is_pinned,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


def update_journal_entry(
    db: Session, entry: JournalEntry, payload: JournalEntryUpdate
) -> JournalEntry:
    """Apply partial updates to an existing journal entry."""
    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(entry, field, value)
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


def delete_journal_entry(db: Session, entry: JournalEntry) -> None:
    """Permanently delete a journal entry."""
    db.delete(entry)
    db.commit()


def _format_checkin_markdown(checkin: DailyCheckin) -> str:
    """Build structured Markdown from a DailyCheckin record."""
    sections: list[str] = []
    if checkin.top_priority:
        status_mark = "x" if checkin.priority_completed else " "
        sections.append(f"## Top Priority\n- [{status_mark}] {checkin.top_priority}")

    meta_parts: list[str] = []
    if checkin.mood:
        meta_parts.append(f"**Mood:** {checkin.mood}")
    if checkin.energy_level is not None:
        meta_parts.append(f"**Energy:** {checkin.energy_level}/5")
    if meta_parts:
        sections.append(" · ".join(meta_parts))

    if checkin.reflection:
        sections.append(f"## Reflection\n{checkin.reflection}")

    return "\n\n".join(sections)


def carry_over_checkin_to_journal(
    db: Session,
    *,
    target_date: date | None = None,
    title: str | None = None,
) -> JournalEntry:
    """Carry over a Daily Check-in reflection into a Markdown journal entry."""
    checkin_date = target_date or resolve_today_date(db)
    checkin = db.scalars(
        select(DailyCheckin).where(DailyCheckin.checkin_date == checkin_date)
    ).first()
    if checkin is None:
        raise CheckinNotFoundError(f"No daily check-in found for {checkin_date.isoformat()}")

    has_content = any(
        [
            bool(checkin.top_priority and checkin.top_priority.strip()),
            bool(checkin.reflection and checkin.reflection.strip()),
            bool(checkin.mood and checkin.mood.strip()),
            checkin.energy_level is not None,
        ]
    )
    if not has_content:
        raise EmptyCheckinError(
            f"Daily check-in for {checkin_date.isoformat()} has no reflection or priority to carry over"
        )

    markdown = _format_checkin_markdown(checkin)
    resolved_title = title or f"Daily Reflection — {checkin_date.isoformat()}"

    existing = db.scalars(
        select(JournalEntry).where(
            JournalEntry.source_checkin_date == checkin_date,
            JournalEntry.is_archived.is_(False),
        )
    ).first()

    if existing is not None:
        existing.title = resolved_title
        existing.content = markdown
        existing.mood = checkin.mood
        existing_tags = list(existing.tags or [])
        if "daily-checkin" not in existing_tags:
            existing_tags.append("daily-checkin")
        existing.tags = existing_tags
        db.add(existing)
        db.commit()
        db.refresh(existing)
        return existing

    entry = JournalEntry(
        title=resolved_title,
        content=markdown,
        entry_type="reflection",
        entry_date=checkin_date,
        mood=checkin.mood,
        tags=["daily-checkin"],
        source_checkin_date=checkin_date,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


def get_journal_metrics(db: Session, today: date) -> JournalMetrics:
    """Compute aggregate journal metrics for active (non-archived) entries."""
    entries = list(
        db.scalars(
            select(JournalEntry).where(JournalEntry.is_archived.is_(False))
        ).all()
    )
    week_start = today - timedelta(days=6)
    unique_tags: set[str] = set()
    entries_this_week = 0
    pinned_count = 0

    for entry in entries:
        if week_start <= entry.entry_date <= today:
            entries_this_week += 1
        if entry.is_pinned:
            pinned_count += 1
        for tag in entry.tags or []:
            if tag.strip():
                unique_tags.add(tag.strip().lower())

    return JournalMetrics(
        total_entries=len(entries),
        entries_this_week=entries_this_week,
        pinned_count=pinned_count,
        unique_tags_count=len(unique_tags),
    )
