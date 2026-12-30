from datetime import date, timedelta
import unittest

from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.api.v1 import dashboard, health
from app.db.base import Base
from app.main import app
from app.schemas.health import HealthLogUpsert, WorkoutCreate, WorkoutUpdate


class Phase7HealthTests(unittest.TestCase):
    """Tests for Phase 7 Health & Fitness workouts, daily logs, summary, and Dashboard."""

    def setUp(self) -> None:
        self.engine = create_engine("sqlite:///:memory:", future=True)
        Base.metadata.create_all(self.engine)
        self.SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=self.engine)
        self.db = self.SessionLocal()

    def tearDown(self) -> None:
        self.db.close()
        self.engine.dispose()

    def test_phase7_routes_registered(self) -> None:
        paths = {route.path for route in app.routes}
        expected = {
            "/api/v1/health-fitness/summary",
            "/api/v1/health-fitness/logs",
            "/api/v1/health-fitness/logs/{log_date}",
            "/api/v1/health-fitness/workouts",
            "/api/v1/health-fitness/workouts/{workout_id}",
        }
        self.assertTrue(expected.issubset(paths))

    def test_workouts_crud_and_filters(self) -> None:
        # 2026-12-21 is a Monday
        today = date(2026, 12, 21)
        w1 = health.create_workout(
            WorkoutCreate(
                workout_date=today,
                title="  Upper Body Strength  ",
                workout_type="strength",
                duration_minutes=50,
                intensity="high",
                calories_burned=420,
                notes="  PR on bench press  ",
            ),
            db=self.db,
        )
        self.assertEqual(w1.title, "Upper Body Strength")
        self.assertEqual(w1.notes, "PR on bench press")

        w2 = health.create_workout(
            WorkoutCreate(
                workout_date=today - timedelta(days=10),
                title="Easy Recovery Walk",
                workout_type="walk",
                duration_minutes=30,
                intensity="low",
            ),
            db=self.db,
        )

        strength_only = health.list_workouts(workout_type="strength", db=self.db)
        self.assertEqual([w.id for w in strength_only], [w1.id])

        updated = health.update_workout(
            w2.id,
            WorkoutUpdate(duration_minutes=40, intensity="moderate"),
            db=self.db,
        )
        self.assertEqual(updated.duration_minutes, 40)
        self.assertEqual(updated.intensity, "moderate")

        health.delete_workout(w2.id, db=self.db)
        with self.assertRaises(HTTPException) as ctx:
            health.update_workout(w2.id, WorkoutUpdate(title="Missing"), db=self.db)
        self.assertEqual(ctx.exception.status_code, 404)

    def test_daily_health_logs_summary_and_dashboard(self) -> None:
        today = date(2026, 12, 21)
        health.upsert_health_log(
            today - timedelta(days=1),
            HealthLogUpsert(
                sleep_hours=7.0,
                sleep_quality=4,
                steps=8000,
                water_ml=2200,
                weight_kg=73.0,
                resting_hr=59,
                energy_rating=4,
            ),
            db=self.db,
        )
        health.upsert_health_log(
            today,
            HealthLogUpsert(
                sleep_hours=8.0,
                sleep_quality=5,
                steps=10000,
                water_ml=2600,
                weight_kg=72.6,
                resting_hr=57,
                energy_rating=5,
            ),
            db=self.db,
        )
        health.create_workout(
            WorkoutCreate(
                workout_date=today,
                title="Tempo Run",
                workout_type="cardio",
                duration_minutes=35,
                intensity="high",
            ),
            db=self.db,
        )

        # Partial upsert preserves existing weight_kg
        patched = health.upsert_health_log(
            today,
            HealthLogUpsert(notes="Feeling refreshed"),
            db=self.db,
        )
        self.assertEqual(patched.weight_kg, 72.6)
        self.assertEqual(patched.notes, "Feeling refreshed")

        summary = health.read_health_summary(db=self.db, target_date=today)
        self.assertEqual(summary.workouts_this_week, 1)
        self.assertEqual(summary.workout_minutes_this_week, 35)
        self.assertEqual(summary.avg_sleep_hours_7d, 7.5)
        self.assertEqual(summary.avg_steps_7d, 9000)
        self.assertEqual(summary.avg_energy_7d, 4.5)
        self.assertEqual(summary.latest_weight_kg, 72.6)
        self.assertEqual(summary.latest_resting_hr, 57)
        self.assertTrue(summary.today_log_exists)

        overview = dashboard.read_dashboard_overview(target_date=today, db=self.db)
        self.assertEqual(overview.health_metrics.workouts_this_week, 1)
        self.assertEqual(overview.health_metrics.avg_sleep_hours_7d, 7.5)
        health_mod = next(m for m in overview.modules if m.id == "health")
        self.assertEqual(health_mod.status, "active")
        self.assertEqual(health_mod.route, "/health")

        health.delete_health_log(today, db=self.db)
        with self.assertRaises(HTTPException) as ctx:
            health.read_health_log(today, db=self.db)
        self.assertEqual(ctx.exception.status_code, 404)


if __name__ == "__main__":
    unittest.main()
