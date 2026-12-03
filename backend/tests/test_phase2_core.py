from datetime import date
import unittest

from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.api.v1 import daily, dashboard, inbox, settings as settings_api
from app.db.base import Base
from app.main import app
from app.schemas.daily import DailyCheckinUpsert
from app.schemas.inbox import InboxItemCreate, InboxItemUpdate
from app.schemas.settings import WorkspaceSettingsUpdate


class Phase2CoreTests(unittest.TestCase):
    """Smoke tests for Phase 2 models, schemas, services, and API handlers."""

    def setUp(self) -> None:
        self.engine = create_engine("sqlite:///:memory:", future=True)
        Base.metadata.create_all(self.engine)
        self.SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=self.engine)
        self.db = self.SessionLocal()

    def tearDown(self) -> None:
        self.db.close()
        self.engine.dispose()

    def test_routes_registered(self) -> None:
        paths = {route.path for route in app.routes}
        expected = {
            "/health",
            "/health/db",
            "/api/v1/dashboard",
            "/api/v1/settings",
            "/api/v1/daily/today",
            "/api/v1/daily/recent",
            "/api/v1/inbox",
            "/api/v1/inbox/{item_id}",
        }
        self.assertTrue(expected.issubset(paths))

    def test_settings_lifecycle(self) -> None:
        initial = settings_api.read_settings(self.db)
        self.assertEqual(initial.workspace_title, "LifeOS")
        self.assertEqual(initial.default_theme, "light")

        updated = settings_api.patch_settings(
            WorkspaceSettingsUpdate(
                workspace_title="My LifeOS",
                display_name="Alex",
                timezone="Asia/Kolkata",
                default_theme="dark",
            ),
            self.db,
        )
        self.assertEqual(updated.workspace_title, "My LifeOS")
        self.assertEqual(updated.display_name, "Alex")
        self.assertEqual(updated.timezone, "Asia/Kolkata")
        self.assertEqual(updated.default_theme, "dark")

    def test_daily_checkin_and_inbox_dashboard_flow(self) -> None:
        target = date(2026, 12, 3)

        empty_checkin = daily.read_today_checkin(target_date=target, db=self.db)
        self.assertIsNone(empty_checkin.id)
        self.assertEqual(empty_checkin.checkin_date, target)

        saved_checkin = daily.upsert_today_checkin(
            DailyCheckinUpsert(
                top_priority="Ship Phase 2 Core Shell",
                priority_completed=False,
                energy_level=4,
                mood="Focused",
                reflection="Clean architecture.",
            ),
            target_date=target,
            db=self.db,
        )
        self.assertIsNotNone(saved_checkin.id)
        self.assertEqual(saved_checkin.top_priority, "Ship Phase 2 Core Shell")
        self.assertEqual(saved_checkin.energy_level, 4)

        item1 = inbox.create_item(
            InboxItemCreate(content="  Draft tasks schema  ", category="task", is_pinned=True),
            self.db,
        )
        item2 = inbox.create_item(
            InboxItemCreate(content="Explore habit streak charts", category="idea"),
            self.db,
        )
        self.assertEqual(item1.content, "Draft tasks schema")

        overview = dashboard.read_dashboard_overview(target_date=target, db=self.db)
        self.assertEqual(overview.recent_checkins_count, 1)
        self.assertEqual(overview.inbox_metrics.active_total, 2)
        self.assertEqual(overview.inbox_metrics.open_tasks, 1)
        self.assertEqual(overview.inbox_metrics.pinned_count, 1)
        self.assertEqual(overview.recent_inbox_items[0].id, item1.id)

        archived = inbox.update_item(
            item2.id, InboxItemUpdate(is_archived=True, is_done=True), self.db
        )
        self.assertTrue(archived.is_archived)
        self.assertTrue(archived.is_done)

        active_list = inbox.list_items(archived=False, db=self.db)
        self.assertEqual([i.id for i in active_list], [item1.id])

        inbox.delete_item(item2.id, self.db)
        with self.assertRaises(HTTPException) as ctx:
            inbox.update_item(item2.id, InboxItemUpdate(is_pinned=True), self.db)
        self.assertEqual(ctx.exception.status_code, 404)


if __name__ == "__main__":
    unittest.main()
