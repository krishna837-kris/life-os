from datetime import date, timedelta
import unittest

from fastapi import HTTPException
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

from app.api.v1 import dashboard, inbox, projects, tasks
from app.db.base import Base
from app.main import app
from app.schemas.inbox import InboxItemCreate, InboxPromoteToTask
from app.schemas.project import ProjectCreate, ProjectUpdate
from app.schemas.task import TaskCreate, TaskUpdate


class Phase3TasksTests(unittest.TestCase):
    """Tests for Phase 3 Projects, Tasks, Inbox promotion, and Dashboard task metrics."""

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

    def test_phase3_routes_registered(self) -> None:
        paths = {route.path for route in app.routes}
        expected = {
            "/api/v1/projects",
            "/api/v1/projects/{project_id}",
            "/api/v1/tasks",
            "/api/v1/tasks/{task_id}",
            "/api/v1/inbox/{item_id}/promote",
        }
        self.assertTrue(expected.issubset(paths))

    def test_projects_and_tasks_lifecycle_and_filters(self) -> None:
        today = date(2026, 12, 3)
        yesterday = today - timedelta(days=1)
        tomorrow = today + timedelta(days=1)

        proj = projects.create_project(
            ProjectCreate(name="  LifeOS v1  ", description="Core roadmap", color="indigo"),
            self.db,
        )
        self.assertEqual(proj.name, "LifeOS v1")
        self.assertEqual(proj.open_tasks, 0)

        t1 = tasks.create_task(
            TaskCreate(
                title="Fix overdue bug",
                priority="urgent",
                due_date=yesterday,
                project_id=proj.id,
            ),
            self.db,
        )
        t2 = tasks.create_task(
            TaskCreate(
                title="Write Phase 3 docs",
                priority="medium",
                status="in_progress",
                due_date=today,
                project_id=proj.id,
            ),
            self.db,
        )
        t3 = tasks.create_task(
            TaskCreate(
                title="Unassigned future task",
                priority="low",
                due_date=tomorrow,
            ),
            self.db,
        )

        # Project counts reflect 2 open tasks
        proj_list = projects.list_projects(db=self.db)
        self.assertEqual(len(proj_list), 1)
        self.assertEqual(proj_list[0].open_tasks, 2)

        # Filtering by overdue and today
        overdue = tasks.list_tasks(db=self.db, due_filter="overdue", target_date=today)
        self.assertEqual([t.id for t in overdue], [t1.id])

        due_today = tasks.list_tasks(db=self.db, due_filter="today", target_date=today)
        self.assertEqual([t.id for t in due_today], [t2.id])

        unassigned = tasks.list_tasks(db=self.db, unassigned=True, target_date=today)
        self.assertEqual([t.id for t in unassigned], [t3.id])

        # Completing t1 sets completed_at and updates counts
        done_t1 = tasks.update_task(t1.id, TaskUpdate(status="done"), self.db)
        self.assertEqual(done_t1.status, "done")
        self.assertIsNotNone(done_t1.completed_at)

        # Reopening clears completed_at
        reopened_t1 = tasks.update_task(t1.id, TaskUpdate(status="todo"), self.db)
        self.assertIsNone(reopened_t1.completed_at)

        # Dashboard overview includes task_metrics & active tasks module
        overview = dashboard.read_dashboard_overview(target_date=today, db=self.db)
        self.assertEqual(overview.task_metrics.total_open, 3)
        self.assertEqual(overview.task_metrics.overdue, 1)
        self.assertEqual(overview.task_metrics.due_today, 1)
        tasks_module = next(m for m in overview.modules if m.id == "tasks")
        self.assertEqual(tasks_module.status, "active")
        self.assertEqual(tasks_module.route, "/tasks")

        # Deleting project keeps tasks with project_id=None
        projects.update_project(proj.id, ProjectUpdate(color="emerald"), self.db)
        projects.delete_project(proj.id, self.db)
        refreshed_t2 = tasks.list_tasks(db=self.db, search="Phase 3 docs", target_date=today)
        self.assertEqual(len(refreshed_t2), 1)
        self.assertIsNone(refreshed_t2[0].project_id)

        # Invalid project_id returns 404
        with self.assertRaises(HTTPException) as ctx:
            tasks.create_task(TaskCreate(title="Bad project", project_id=9999), self.db)
        self.assertEqual(ctx.exception.status_code, 404)

    def test_promote_inbox_item_to_task(self) -> None:
        proj = projects.create_project(ProjectCreate(name="Inbox Triage"), self.db)
        item = inbox.create_item(
            InboxItemCreate(content="Schedule dentist appointment", category="task"),
            self.db,
        )

        result = inbox.promote_item_to_task(
            item.id,
            InboxPromoteToTask(project_id=proj.id, priority="high", archive_inbox_item=True),
            self.db,
        )
        self.assertEqual(result.task.title, "Schedule dentist appointment")
        self.assertEqual(result.task.priority, "high")
        self.assertEqual(result.task.project_id, proj.id)
        self.assertTrue(result.inbox_item.is_archived)

        active_inbox = inbox.list_items(db=self.db, archived=False)
        self.assertEqual(active_inbox, [])


if __name__ == "__main__":
    unittest.main()
