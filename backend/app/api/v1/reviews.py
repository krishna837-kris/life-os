from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.review import (
    ReviewGenerateRequest,
    ReviewPeriodType,
    ReviewRead,
    ReviewSnapshot,
    ReviewStatus,
    ReviewUpdate,
)
from app.services import daily_service, review_service

router = APIRouter(prefix="/reviews", tags=["Reviews"])


@router.get("", response_model=list[ReviewRead])
def list_reviews(
    db: Session = Depends(get_db),
    period_type: Annotated[ReviewPeriodType | None, Query()] = None,
    review_status: Annotated[ReviewStatus | None, Query(alias="status")] = None,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
):
    """List saved weekly and monthly reviews ordered newest period first."""
    rows = review_service.list_reviews(
        db,
        period_type=period_type,
        status=review_status,
        limit=limit,
    )
    return [review_service.serialize_review(db, r) for r in rows]


@router.get("/preview", response_model=ReviewSnapshot)
def preview_review_snapshot(
    db: Session = Depends(get_db),
    period_type: Annotated[ReviewPeriodType, Query()] = "weekly",
    reference_date: Annotated[date | None, Query()] = None,
):
    """Compute a live cross-module roll-up snapshot without creating a review record."""
    ref = reference_date or daily_service.resolve_today_date(db)
    start, end = review_service.resolve_period_bounds(period_type, ref)
    return review_service.compute_period_snapshot(db, start, end)


@router.post("/generate", response_model=ReviewRead, status_code=status.HTTP_201_CREATED)
def generate_review(
    payload: ReviewGenerateRequest,
    db: Session = Depends(get_db),
):
    """Create or open a review draft for the target week or month with a fresh snapshot."""
    ref = payload.reference_date or daily_service.resolve_today_date(db)
    review = review_service.get_or_generate_review(
        db,
        period_type=payload.period_type,
        reference_date=ref,
    )
    return review_service.serialize_review(db, review)


@router.get("/{review_id}", response_model=ReviewRead)
def read_review(review_id: int, db: Session = Depends(get_db)):
    """Fetch a single review by id."""
    review = review_service.get_review(db, review_id)
    if review is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Review {review_id} not found",
        )
    return review_service.serialize_review(db, review)


@router.patch("/{review_id}", response_model=ReviewRead)
def update_review(
    review_id: int,
    payload: ReviewUpdate,
    db: Session = Depends(get_db),
):
    """Update reflection text, rating, status, or refresh a review's snapshot."""
    review = review_service.get_review(db, review_id)
    if review is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Review {review_id} not found",
        )
    updated = review_service.update_review(db, review, payload)
    return review_service.serialize_review(db, updated)


@router.delete("/{review_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_review(review_id: int, db: Session = Depends(get_db)):
    """Permanently delete a review."""
    review = review_service.get_review(db, review_id)
    if review is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Review {review_id} not found",
        )
    review_service.delete_review(db, review)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
