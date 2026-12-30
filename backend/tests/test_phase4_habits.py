from datetime import date, timedelta
import unittest

from fastapi import HTTPException
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

from app.api.v1 import dashboard, habits
from app.db.base import Base
from app.main import app
from app.schemas.habit import HabitCreate, HabitLogToggle, HabitUpdate


class Phase4HabitsTests(unittest.TestCase):
    """Tests for Phase 4 Habits & Routines models, streak logic, and API handlers."""

    def setUp(self) -> None:
        self.engine = create_engine("sqlite:///:memory:", future=True)

        @event.listens_for(self.engine, "connect")
        def _enable_sqlite_fk(dbapi_conn, _conn_record):
            cursor = dbapi_conn.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

        Base.metadata.create_all(self.engine)
        self.SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=self.engine)
        self.db = self.SessionLocal()

    def tearDown(self) -> None:
        self.db.close()
        self.engine.dispose()

    def test_phase4_routes_registered(self) -> None:
        paths = {route.path for route in app.routes}
        expected = {
            "/api/v1/habits",
            "/api/v1/habits/{habit_id}",
            "/api/v1/habits/{habit_id}/check-in",
        }
        self.assertTrue(expected.issubset(paths))

    def test_daily_habit_streaks_and_toggle(self) -> None:
        today = date(2026, 12, 3)
        h = habits.create_habit(
            HabitCreate(name="  Morning Walk  ", cadence="daily", color="emerald"),
            db=self.db,
            target_date=today,
        )
        self.assertEqual(h.name, "Morning Walk")
        self.assertFalse(h.completed_today)
        self.assertEqual(h.current_streak, 0)
        self.assertEqual(len(h.recent_days), 14)

        h30 = habits.list_habits(db=self.db, target_date=today, history_days=30)
        self.assertEqual(len(h30[0].recent_days), 30)

        # Log yesterday and 2 days ago: streak is 2 and still alive before today's check-in
        habits.toggle_habit_check_in(
            h.id,
            HabitLogToggle(log_date=today - timedelta(days=2), completed=True),
            db=self.db,
            target_date=today,
        )
        after_yesterday = habits.toggle_habit_check_in(
            h.id,
            HabitLogToggle(log_date=today - timedelta(days=1), completed=True),
            db=self.db,
            target_date=today,
        )
        self.assertFalse(after_yesterday.completed_today)
        self.assertEqual(after_yesterday.current_streak, 2)
        self.assertEqual(after_yesterday.best_streak, 2)

        # Toggle today -> streak becomes 3
        after_today = habits.toggle_habit_check_in(
            h.id,
            HabitLogToggle(),
            db=self.db,
            target_date=today,
        )
        self.assertTrue(after_today.completed_today)
        self.assertEqual(after_today.current_streak, 3)
        self.assertEqual(after_today.best_streak, 3)

        # Dashboard reflects habit_metrics & active habits module
        overview = dashboard.read_dashboard_overview(target_date=today, db=self.db)
        self.assertEqual(overview.habit_metrics.active_habits, 1)
        self.assertEqual(overview.habit_metrics.completed_today, 1)
        self.assertEqual(overview.habit_metrics.completion_rate_today, 100)
        habits_module = next(m for m in overview.modules if m.id == "habits")
        self.assertEqual(habits_module.status, "active")
        self.assertEqual(habits_module.route, "/habits")

        # Toggle today off again -> streak drops back to 2
        untoggled = habits.toggle_habit_check_in(
            h.id,
            HabitLogToggle(),
            db=self.db,
            target_date=today,
        )
        self.assertFalse(untoggled.completed_today)
        self.assertEqual(untoggled.current_streak, 2)

    def test_weekly_habit_streaks_and_archive_delete(self) -> None:
        # 2026-12-03 is a Thursday; week start is Monday 2026-11-30
        today = date(2026, 12, 3)
        h = habits.create_habit(
            HabitCreate(
                name="Strength Training",
                cadence="weekly",
                target_per_week=2,
                color="indigo",
            ),
            db=self.db,
            target_date=today,
        )

        # Two completions last week (Mon 2026-11-23, Wed 2026-11-25) -> 1-week streak
        habits.toggle_habit_check_in(
            h.id,
            HabitLogToggle(log_date=date(2026, 11, 23), completed=True),
            db=self.db,
            target_date=today,
        )
        after_last_week = habits.toggle_habit_check_in(
            h.id,
            HabitLogToggle(log_date=date(2026, 11, 25), completed=True),
            db=self.db,
            target_date=today,
        )
        self.assertEqual(after_last_week.current_streak, 1)

        # Two completions this week -> 2-week streak
        habits.toggle_habit_check_in(
            h.id,
            HabitLogToggle(log_date=date(2026, 11, 30), completed=True),
            db=self.db,
            target_date=today,
        )
        after_this_week = habits.toggle_habit_check_in(
            h.id,
            HabitLogToggle(log_date=today, completed=True),
            db=self.db,
            target_date=today,
        )
        self.assertEqual(after_this_week.weekly_completions, 2)
        self.assertEqual(after_this_week.current_streak, 2)
        self.assertEqual(after_this_week.best_streak, 2)

        archived = habits.update_habit(
            h.id, HabitUpdate(is_archived=True), db=self.db, target_date=today
        )
        self.assertTrue(archived.is_archived)
        self.assertEqual(habits.list_habits(db=self.db, target_date=today), [])

        habits.delete_habit(h.id, db=self.db)
        with self.assertRaises(HTTPException) as ctx:
            habits.toggle_habit_check_in(h.id, db=self.db, target_date=today)
        self.assertEqual(ctx.exception.status_code, 404)


if __name__ == "__main__":
    unittest.main()
