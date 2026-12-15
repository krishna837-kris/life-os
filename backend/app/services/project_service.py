from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.models.project import Project
from app.models.task import Task
from app.schemas.project import ProjectCreate, ProjectRead, ProjectUpdate


def list_projects(db: Session, *, include_archived: bool = False) -> list[ProjectRead]:
    """Return projects ordered by name with open and completed task counts."""
    stmt = (
        select(
            Project,
            func.coalesce(
                func.sum(case((Task.status != "done", 1), else_=0)), 0
            ).label("open_tasks"),
            func.coalesce(
                func.sum(case((Task.status == "done", 1), else_=0)), 0
            ).label("completed_tasks"),
        )
        .outerjoin(Task, Task.project_id == Project.id)
        .group_by(Project.id)
        .order_by(Project.is_archived.asc(), Project.name.asc())
    )
    if not include_archived:
        stmt = stmt.where(Project.is_archived.is_(False))

    rows = db.execute(stmt).all()
    results: list[ProjectRead] = []
    for project, open_tasks, completed_tasks in rows:
        results.append(
            ProjectRead(
                id=project.id,
                name=project.name,
                description=project.description,
                color=project.color,
                is_archived=project.is_archived,
                open_tasks=int(open_tasks),
                completed_tasks=int(completed_tasks),
                created_at=project.created_at,
                updated_at=project.updated_at,
            )
        )
    return results


def get_project(db: Session, project_id: int) -> Project | None:
    """Fetch a single Project ORM row by primary key."""
    return db.get(Project, project_id)


def to_project_read(db: Session, project: Project) -> ProjectRead:
    """Serialize a Project ORM row along with its task counts."""
    row = db.execute(
        select(
            func.coalesce(
                func.sum(case((Task.status != "done", 1), else_=0)), 0
            ).label("open_tasks"),
            func.coalesce(
                func.sum(case((Task.status == "done", 1), else_=0)), 0
            ).label("completed_tasks"),
        ).where(Task.project_id == project.id)
    ).one()

    return ProjectRead(
        id=project.id,
        name=project.name,
        description=project.description,
        color=project.color,
        is_archived=project.is_archived,
        open_tasks=int(row.open_tasks),
        completed_tasks=int(row.completed_tasks),
        created_at=project.created_at,
        updated_at=project.updated_at,
    )


def create_project(db: Session, payload: ProjectCreate) -> Project:
    """Persist a new LifeOS project."""
    description = payload.description.strip() if payload.description else None
    project = Project(
        name=payload.name,
        description=description or None,
        color=payload.color,
    )
    db.add(project)
    db.commit()
    db.refresh(project)
    return project


def update_project(
    db: Session, project: Project, payload: ProjectUpdate
) -> Project:
    """Apply partial updates to an existing project."""
    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        if field == "description" and isinstance(value, str):
            value = value.strip() or None
        setattr(project, field, value)
    db.add(project)
    db.commit()
    db.refresh(project)
    return project


def delete_project(db: Session, project: Project) -> None:
    """Delete a project (associated tasks remain with project_id set to NULL)."""
    db.delete(project)
    db.commit()
