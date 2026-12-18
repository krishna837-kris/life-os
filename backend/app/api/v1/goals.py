from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.goal import (
    GoalCreate,
    GoalRead,
    GoalStatus,
    GoalUpdate,
    MilestoneCreate,
    MilestoneUpdate,
)
from app.services import goal_service

router = APIRouter(prefix="/goals", tags=["Goals"])


@router.get("", response_model=list[GoalRead])
def list_goals(
    db: Session = Depends(get_db),
    status_filter: Annotated[
        Literal["all", "active", GoalStatus] | None, Query(alias="status")
    ] = None,
    include_archived: Annotated[bool, Query()] = False,
    search: Annotated[str | None, Query()] = None,
):
    """List goals with milestones, computed progress, and linked tasks/habits."""
    return goal_service.list_goals(
        db,
        status=status_filter,
        include_archived=include_archived,
        search=search,
    )


@router.post("", response_model=GoalRead, status_code=status.HTTP_201_CREATED)
def create_goal(payload: GoalCreate, db: Session = Depends(get_db)):
    """Create a new time-bound goal with optional initial milestones."""
    goal = goal_service.create_goal(db, payload)
    return goal_service.serialize_goal(goal)


@router.get("/{goal_id}", response_model=GoalRead)
def get_goal(goal_id: int, db: Session = Depends(get_db)):
    """Retrieve a single goal by ID."""
    goal = goal_service.get_goal(db, goal_id)
    if goal is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Goal {goal_id} not found",
        )
    return goal_service.serialize_goal(goal)


@router.patch("/{goal_id}", response_model=GoalRead)
def update_goal(goal_id: int, payload: GoalUpdate, db: Session = Depends(get_db)):
    """Update a goal's details, status, manual progress, target date, or archive state."""
    goal = goal_service.get_goal(db, goal_id)
    if goal is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Goal {goal_id} not found",
        )
    updated = goal_service.update_goal(db, goal, payload)
    return goal_service.serialize_goal(updated)


@router.delete("/{goal_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_goal(goal_id: int, db: Session = Depends(get_db)):
    """Delete a goal and its milestones (linked tasks and habits are preserved)."""
    goal = goal_service.get_goal(db, goal_id)
    if goal is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Goal {goal_id} not found",
        )
    goal_service.delete_goal(db, goal)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/{goal_id}/milestones",
    response_model=GoalRead,
    status_code=status.HTTP_201_CREATED,
)
def add_milestone(
    goal_id: int,
    payload: MilestoneCreate,
    db: Session = Depends(get_db),
):
    """Add a milestone to an existing goal and return the updated goal."""
    goal = goal_service.get_goal(db, goal_id)
    if goal is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Goal {goal_id} not found",
        )
    updated = goal_service.add_milestone(db, goal, payload)
    return goal_service.serialize_goal(updated)


@router.patch("/{goal_id}/milestones/{milestone_id}", response_model=GoalRead)
def update_milestone(
    goal_id: int,
    milestone_id: int,
    payload: MilestoneUpdate,
    db: Session = Depends(get_db),
):
    """Update or toggle completion of a milestone and return the updated goal."""
    goal = goal_service.get_goal(db, goal_id)
    if goal is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Goal {goal_id} not found",
        )
    milestone = goal_service.get_milestone(db, goal_id, milestone_id)
    if milestone is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Milestone {milestone_id} not found for Goal {goal_id}",
        )
    updated = goal_service.update_milestone(db, goal, milestone, payload)
    return goal_service.serialize_goal(updated)


@router.delete("/{goal_id}/milestones/{milestone_id}", response_model=GoalRead)
def delete_milestone(
    goal_id: int,
    milestone_id: int,
    db: Session = Depends(get_db),
):
    """Delete a milestone from a goal and return the updated goal."""
    goal = goal_service.get_goal(db, goal_id)
    if goal is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Goal {goal_id} not found",
        )
    milestone = goal_service.get_milestone(db, goal_id, milestone_id)
    if milestone is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Milestone {milestone_id} not found for Goal {goal_id}",
        )
    updated = goal_service.delete_milestone(db, goal, milestone)
    return goal_service.serialize_goal(updated)
