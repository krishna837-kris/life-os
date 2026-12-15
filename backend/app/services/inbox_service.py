from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.models.inbox_item import InboxItem
from app.models.task import Task
from app.schemas.dashboard import InboxMetrics
from app.schemas.inbox import InboxItemCreate, InboxItemUpdate, InboxPromoteToTask
from app.schemas.task import TaskCreate
from app.services import task_service


def list_inbox_items(
    db: Session,
    *,
    category: str | None = None,
    archived: bool = False,
    search: str | None = None,
    limit: int = 100,
) -> list[InboxItem]:
    """Return inbox items filtered by archive state, category, and optional search text."""
    stmt = select(InboxItem).where(InboxItem.is_archived.is_(archived))
    if category and category != "all":
        stmt = stmt.where(InboxItem.category == category)
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        stmt = stmt.where(InboxItem.content.ilike(pattern))

    stmt = stmt.order_by(
        InboxItem.is_pinned.desc(),
        InboxItem.is_done.asc(),
        InboxItem.created_at.desc(),
    ).limit(limit)
    return list(db.scalars(stmt).all())


def create_inbox_item(db: Session, payload: InboxItemCreate) -> InboxItem:
    """Persist a new quick-capture inbox item."""
    item = InboxItem(
        content=payload.content,
        category=payload.category,
        is_pinned=payload.is_pinned,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


def get_inbox_item(db: Session, item_id: int) -> InboxItem | None:
    """Fetch a single inbox item by primary key."""
    return db.get(InboxItem, item_id)


def update_inbox_item(
    db: Session, item: InboxItem, payload: InboxItemUpdate
) -> InboxItem:
    """Apply partial updates to an existing inbox item."""
    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(item, field, value)
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


def delete_inbox_item(db: Session, item: InboxItem) -> None:
    """Permanently delete an inbox item."""
    db.delete(item)
    db.commit()


def promote_inbox_item_to_task(
    db: Session, item: InboxItem, payload: InboxPromoteToTask
) -> tuple[Task, InboxItem]:
    """Convert an inbox item into a structured Task and optionally archive the inbox entry."""
    task = task_service.create_task(
        db,
        TaskCreate(
            title=item.content[:240],
            description=item.content if len(item.content) > 240 else None,
            priority=payload.priority,
            due_date=payload.due_date,
            project_id=payload.project_id,
            status="done" if item.is_done else "todo",
        ),
    )

    if payload.archive_inbox_item:
        item.is_archived = True
        db.add(item)
        db.commit()
        db.refresh(item)

    return task, item


def get_inbox_metrics(db: Session) -> InboxMetrics:
    """Compute aggregate counts for active, task, pinned, and archived inbox items."""
    row = db.execute(
        select(
            func.coalesce(
                func.sum(case((InboxItem.is_archived.is_(False), 1), else_=0)), 0
            ).label("active_total"),
            func.coalesce(
                func.sum(
                    case(
                        (
                            InboxItem.is_archived.is_(False)
                            & (InboxItem.category == "task")
                            & InboxItem.is_done.is_(False),
                            1,
                        ),
                        else_=0,
                    )
                ),
                0,
            ).label("open_tasks"),
            func.coalesce(
                func.sum(
                    case(
                        (
                            InboxItem.is_archived.is_(False)
                            & InboxItem.is_pinned.is_(True),
                            1,
                        ),
                        else_=0,
                    )
                ),
                0,
            ).label("pinned_count"),
            func.coalesce(
                func.sum(case((InboxItem.is_archived.is_(True), 1), else_=0)), 0
            ).label("archived_count"),
        )
    ).one()

    return InboxMetrics(
        active_total=int(row.active_total),
        open_tasks=int(row.open_tasks),
        pinned_count=int(row.pinned_count),
        archived_count=int(row.archived_count),
    )
