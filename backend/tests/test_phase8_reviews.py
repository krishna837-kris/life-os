from datetime import date, datetime, timezone
import unittest

from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.api.v1 import (
    daily,
    dashboard,
    goals,
    habits,
    health,
    journal,
    reviews,
    tasks,
)
from app.db.base import Base
from app.main import app
from app.schemas.daily import DailyCheckinUpsert
from app.schemas.goal import GoalCreate, MilestoneCreate, MilestoneUpdate
from app.schemas.habit import HabitCreate, HabitLogToggle
from app.schemas.health import HealthLogUpsert, WorkoutCreate
from app.schemas.journal import JournalEntryCreate
from app.schemas.review import ReviewGenerateRequest, ReviewUpdate
from app.schemas.task import TaskCreate, TaskUpdate


class Phase8ReviewsTests(unittest.TestCase):
    """Tests for Phase 8 Weekly & Monthly Reviews roll-ups, lifecycle, and Dashboard."""

    def setUp(self) -> None:
        self.engine = create_engine("sqlite:///:memory:", future=True)
        Base.metadata.create_all(self.engine)
        self.SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=self.engine)
        self.db = self.SessionLocal()

    def tearDown(self) -> None:
        self.db.close()
        self.engine.dispose()

    def test_phase8_routes_registered(self) -> None:
        paths = {route.path for route in app.routes}
        expected = {
            "/api/v1/reviews",
            "/api/v1/reviews/preview",
            "/api/v1/reviews/generate",
            "/api/v1/reviews/{review_id}",
        }
        self.assertTrue(expected.issubset(paths))

    def test_weekly_review_rollup_and_completion_lifecycle(self) -> None:
        # Use today so Task.created_at / completed_at (default now) land inside the current week
        today = date.today()

        daily.upsert_today_checkin(
            DailyCheckinUpsert(
                top_priority="Finish LifeOS v1.0",
                priority_completed=True,
                energy_level=4,
                mood="Focused",
            ),
            target_date=today,
            db=self.db,
        )

        t = tasks.create_task(
            TaskCreate(title="Ship v1.0 release", status="todo", priority="high", due_date=today),
            db=self.db,
        )
        tasks.update_task(t.id, TaskUpdate(status="done"), db=self.db)

        h = habits.create_habit(
            HabitCreate(name="Daily Stretch", cadence="daily", color="emerald"),
            db=self.db,
            target_date=today,
        )
        habits.toggle_habit_check_in(
            h.id,
            HabitLogToggle(log_date=today, completed=True),
            db=self.db,
            target_date=today,
        )

        g = goals.create_goal(GoalCreate(title="Release LifeOS", color="indigo"), db=self.db)
        g_with_ms = goals.add_milestone(
            g.id, MilestoneCreate(title="Complete Reviews module"), db=self.db
        )
        ms_id = g_with_ms.milestones[0].id
        goals.update_milestone(
            g.id, ms_id, MilestoneUpdate(is_completed=True), db=self.db
        )

        journal.create_journal_entry(
            JournalEntryCreate(
                title="Release Notes Draft",
                content="Wrapped up health tracking and weekly reviews cleanly today.",
                entry_type="daily",
                entry_date=today,
                tags=["lifeos", "v1"],
            ),
            db=self.db,
        )

        health.upsert_health_log(
            today,
            HealthLogUpsert(sleep_hours=7.5, steps=9500, energy_rating=4),
            db=self.db,
        )
        health.create_workout(
            WorkoutCreate(
                workout_date=today,
                title="Morning Mobility",
                workout_type="mobility",
                duration_minutes=25,
                intensity="low",
            ),
            db=self.db,
        )

        preview = reviews.preview_review_snapshot(
            period_type="weekly", reference_date=today, db=self.db
        )
        self.assertEqual(preview.checkins_completed, 1)
        self.assertEqual(preview.priorities_completed, 1)
        self.assertEqual(preview.avg_checkin_energy, 4.0)
        self.assertEqual(preview.tasks_completed, 1)
        self.assertEqual(preview.habit_checkins_total, 1)
        self.assertEqual(preview.milestones_completed, 1)
        self.assertEqual(preview.journal_entries_count, 1)
        self.assertEqual(preview.journal_words_total, 9)
        self.assertIn("lifeos", preview.top_journal_tags)
        self.assertEqual(preview.workouts_count, 1)
        self.assertEqual(preview.workout_minutes_total, 25)
        self.assertEqual(preview.avg_sleep_hours, 7.5)
        self.assertEqual(preview.avg_steps, 9500)

        # Generate draft, then re-generating for same period returns same record id
        draft = reviews.generate_review(
            ReviewGenerateRequest(period_type="weekly", reference_date=today),
            db=self.db,
        )
        same_draft = reviews.generate_review(
            ReviewGenerateRequest(period_type="weekly", reference_date=today),
            db=self.db,
        )
        self.assertEqual(draft.id, same_draft.id)
        self.assertEqual(draft.status, "draft")

        # Complete review
        completed = reviews.update_review(
            draft.id,
            ReviewUpdate(
                status="completed",
                overall_rating=5,
                highlights="Shipped Health & Reviews",
                next_focus="Start using LifeOS daily",
                refresh_snapshot=True,
            ),
            db=self.db,
        )
        self.assertEqual(completed.status, "completed")
        self.assertEqual(completed.overall_rating, 5)
        self.assertEqual(completed.highlights, "Shipped Health & Reviews")

        # Monthly review is distinct from weekly
        monthly = reviews.generate_review(
            ReviewGenerateRequest(period_type="monthly", reference_date=today),
            db=self.db,
        )
        self.assertNotEqual(monthly.id, draft.id)
        self.assertEqual(monthly.period_start.day, 1)

        # Dashboard reflects review_metrics and active reviews module
        overview = dashboard.read_dashboard_overview(target_date=today, db=self.db)
        self.assertEqual(overview.review_metrics.total_reviews, 2)
        self.assertEqual(overview.review_metrics.completed_reviews, 1)
        self.assertEqual(overview.review_metrics.draft_reviews, 1)
        reviews_mod = next(m for m in overview.modules if m.id == "reviews")
        self.assertEqual(reviews_mod.status, "active")
        self.assertEqual(reviews_mod.route, "/reviews")

        # Filter & delete
        completed_only = reviews.list_reviews(
            review_status="completed", db=self.db
        )
        self.assertEqual([r.id for r in completed_only], [completed.id])

        reviews.delete_review(monthly.id, db=self.db)
        with self.assertRaises(HTTPException) as ctx:
            reviews.read_review(monthly.id, db=self.db)
        self.assertEqual(ctx.exception.status_code, 404)


if __name__ == "__main__":
    unittest.main()
