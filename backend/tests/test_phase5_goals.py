from datetime import date, timedelta
import unittest

from fastapi import HTTPException
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

from app.api.v1 import dashboard, goals, habits, tasks
from app.db.base import Base
from app.main import app
from app.schemas.goal import (
    GoalCreate,
    GoalUpdate,
    MilestoneCreate,
    MilestoneUpdate,
)
from app.schemas.habit import HabitCreate, HabitUpdate
from app.schemas.task import TaskCreate, TaskUpdate


class Phase5GoalsTests(unittest.TestCase):
    """Tests for Phase 5 Goals, Milestones, Task/Habit links, and Dashboard integration."""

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

    def test_phase5_routes_registered(self) -> None:
        paths = {route.path for route in app.routes}
        expected = {
            "/api/v1/goals",
            "/api/v1/goals/{goal_id}",
            "/api/v1/goals/{goal_id}/milestones",
            "/api/v1/goals/{goal_id}/milestones/{milestone_id}",
        }
        self.assertTrue(expected.issubset(paths))

    def test_goal_milestones_progress_and_status_lifecycle(self) -> None:
        today = date(2026, 12, 4)
        g = goals.create_goal(
            GoalCreate(
                title="  Ship LifeOS Phase 5  ",
                description="Complete Goals & Milestones end-to-end",
                timeframe="Q4 2026",
                target_date=today + timedelta(days=20),
                color="indigo",
                milestones=[
                    MilestoneCreate(title="Design DB schema"),
                    MilestoneCreate(title="Build API endpoints"),
                ],
            ),
            db=self.db,
        )
        self.assertEqual(g.title, "Ship LifeOS Phase 5")
        self.assertTrue(g.has_milestones)
        self.assertEqual(g.milestones_total, 2)
        self.assertEqual(g.milestones_completed, 0)
        self.assertEqual(g.progress_pct, 0)

        # Complete first milestone -> 50%
        m1 = g.milestones[0]
        after_m1 = goals.update_milestone(
            g.id,
            m1.id,
            MilestoneUpdate(is_completed=True),
            db=self.db,
        )
        self.assertEqual(after_m1.milestones_completed, 1)
        self.assertEqual(after_m1.progress_pct, 50)
        self.assertIsNotNone(after_m1.milestones[0].completed_at)

        # Add third milestone -> 1/3 = 33%
        after_add = goals.add_milestone(
            g.id,
            MilestoneCreate(title="Verify frontend build", due_date=today + timedelta(days=5)),
            db=self.db,
        )
        self.assertEqual(after_add.milestones_total, 3)
        self.assertEqual(after_add.progress_pct, 33)

        # Delete uncompleted milestone 2 -> 1/2 = 50%
        m2 = after_add.milestones[1]
        after_del = goals.delete_milestone(g.id, m2.id, db=self.db)
        self.assertEqual(after_del.milestones_total, 2)
        self.assertEqual(after_del.progress_pct, 50)

        # Manual progress goal (no milestones)
        g_manual = goals.create_goal(
            GoalCreate(title="Read 12 books", timeframe="2026", progress=25, color="emerald"),
            db=self.db,
        )
        self.assertFalse(g_manual.has_milestones)
        self.assertEqual(g_manual.progress_pct, 25)

        g_manual_done = goals.update_goal(
            g_manual.id, GoalUpdate(status="completed"), db=self.db
        )
        self.assertEqual(g_manual_done.progress_pct, 100)
        self.assertIsNotNone(g_manual_done.completed_at)

        # Filtering by active excludes completed goals
        active_list = goals.list_goals(db=self.db, status_filter="active")
        self.assertEqual([item.id for item in active_list], [g.id])

        # Archive hides from default list
        goals.update_goal(g.id, GoalUpdate(is_archived=True), db=self.db)
        self.assertEqual(
            [item.id for item in goals.list_goals(db=self.db)],
            [g_manual.id],
        )

    def test_goal_links_tasks_habits_and_dashboard_overview(self) -> None:
        today = date(2026, 12, 4)
        g = goals.create_goal(
            GoalCreate(
                title="Improve Fitness",
                timeframe="Q4 2026",
                milestones=[MilestoneCreate(title="Run 5k")],
            ),
            db=self.db,
        )

        # Link task at creation and habit via update
        t = tasks.create_task(
            TaskCreate(title="Buy running shoes", priority="high", goal_id=g.id),
            db=self.db,
        )
        self.assertEqual(t.goal_id, g.id)
        self.assertIsNotNone(t.goal)
        self.assertEqual(t.goal.title, "Improve Fitness")

        h = habits.create_habit(
            HabitCreate(name="Morning Run", cadence="weekly", target_per_week=3),
            db=self.db,
            target_date=today,
        )
        linked_h = habits.update_habit(
            h.id,
            HabitUpdate(goal_id=g.id),
            db=self.db,
            target_date=today,
        )
        self.assertEqual(linked_h.goal_id, g.id)
        self.assertIsNotNone(linked_h.goal)

        # Filter tasks & habits by goal_id
        goal_tasks = tasks.list_tasks(db=self.db, goal_id=g.id, target_date=today)
        self.assertEqual([item.id for item in goal_tasks], [t.id])
        goal_habits = habits.list_habits(db=self.db, goal_id=g.id, target_date=today)
        self.assertEqual([item.id for item in goal_habits], [h.id])

        # GoalRead includes linked tasks & habits
        fetched = goals.get_goal(g.id, db=self.db)
        self.assertEqual(fetched.open_tasks_count, 1)
        self.assertEqual(fetched.active_habits_count, 1)
        self.assertEqual(fetched.linked_tasks[0].id, t.id)
        self.assertEqual(fetched.linked_habits[0].id, h.id)

        # Dashboard overview includes goal_metrics, active_goals, and active goals module
        overview = dashboard.read_dashboard_overview(target_date=today, db=self.db)
        self.assertEqual(overview.goal_metrics.active_goals, 1)
        self.assertEqual(overview.goal_metrics.milestones_total, 1)
        self.assertEqual(len(overview.active_goals), 1)
        goals_module = next(m for m in overview.modules if m.id == "goals")
        self.assertEqual(goals_module.status, "active")
        self.assertEqual(goals_module.route, "/goals")

        # Invalid goal_id raises 404 for tasks & habits
        with self.assertRaises(HTTPException) as task_ctx:
            tasks.create_task(TaskCreate(title="Bad goal", goal_id=9999), db=self.db)
        self.assertEqual(task_ctx.exception.status_code, 404)

        with self.assertRaises(HTTPException) as habit_ctx:
            habits.create_habit(HabitCreate(name="Bad goal habit", goal_id=9999), db=self.db)
        self.assertEqual(habit_ctx.exception.status_code, 404)

        # Deleting goal preserves tasks and habits with goal_id=None
        goals.delete_goal(g.id, db=self.db)
        refreshed_tasks = tasks.list_tasks(db=self.db, target_date=today)
        refreshed_habits = habits.list_habits(db=self.db, target_date=today)
        self.assertEqual(len(refreshed_tasks), 1)
        self.assertIsNone(refreshed_tasks[0].goal_id)
        self.assertEqual(len(refreshed_habits), 1)
        self.assertIsNone(refreshed_habits[0].goal_id)

        # Unlinking works via PATCH with goal_id=None too
        g2 = goals.create_goal(GoalCreate(title="Temp Goal"), db=self.db)
        tasks.update_task(t.id, TaskUpdate(goal_id=g2.id), db=self.db)
        unlinked = tasks.update_task(t.id, TaskUpdate(goal_id=None), db=self.db)
        self.assertIsNone(unlinked.goal_id)


if __name__ == "__main__":
    unittest.main()
