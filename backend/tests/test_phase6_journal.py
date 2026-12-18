from datetime import date, timedelta
import unittest

from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.api.v1 import daily, dashboard, journal
from app.db.base import Base
from app.main import app
from app.schemas.daily import DailyCheckinUpsert
from app.schemas.journal import (
    JournalCarryOverRequest,
    JournalEntryCreate,
    JournalEntryUpdate,
)


class Phase6JournalTests(unittest.TestCase):
    """Tests for Phase 6 Journal & Notes CRUD, tags, search, check-in carry-over, and Dashboard."""

    def setUp(self) -> None:
        self.engine = create_engine("sqlite:///:memory:", future=True)
        Base.metadata.create_all(self.engine)
        self.SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=self.engine)
        self.db = self.SessionLocal()

    def tearDown(self) -> None:
        self.db.close()
        self.engine.dispose()

    def test_phase6_routes_registered(self) -> None:
        paths = {route.path for route in app.routes}
        expected = {
            "/api/v1/journal",
            "/api/v1/journal/tags",
            "/api/v1/journal/carry-over",
            "/api/v1/journal/{entry_id}",
        }
        self.assertTrue(expected.issubset(paths))

    def test_journal_crud_tags_search_pin_and_archive(self) -> None:
        today = date(2026, 12, 14)
        e1 = journal.create_journal_entry(
            JournalEntryCreate(
                title="  Architecture Notes  ",
                content="## Summary\nDesigning **LifeOS** Phase 6 with [docs](https://example.com).",
                entry_type="note",
                entry_date=today,
                mood="Focused",
                tags=["#LifeOS", "architecture", "lifeos", "  backend  "],
                is_pinned=True,
            ),
            self.db,
        )
        self.assertEqual(e1.title, "Architecture Notes")
        self.assertEqual(e1.tags, ["lifeos", "architecture", "backend"])
        self.assertTrue(e1.is_pinned)
        self.assertGreater(e1.word_count, 5)
        self.assertIn("Summary Designing LifeOS Phase 6", e1.excerpt)

        e2 = journal.create_journal_entry(
            JournalEntryCreate(
                title="Morning Log",
                content="Walked 5km and reviewed weekly priorities.",
                entry_type="daily",
                entry_date=today - timedelta(days=2),
                tags=["health", "lifeos"],
            ),
            self.db,
        )

        # Tag aggregation
        tags = journal.list_journal_tags(db=self.db)
        tag_counts = {t.tag: t.count for t in tags}
        self.assertEqual(tag_counts["lifeos"], 2)
        self.assertEqual(tag_counts["architecture"], 1)

        # Search across title, content, and tags
        by_content = journal.list_journal_entries(db=self.db, search="5km")
        self.assertEqual([e.id for e in by_content], [e2.id])

        by_tag = journal.list_journal_entries(db=self.db, tag="architecture")
        self.assertEqual([e.id for e in by_tag], [e1.id])

        by_pinned = journal.list_journal_entries(db=self.db, pinned_only=True)
        self.assertEqual([e.id for e in by_pinned], [e1.id])

        # Update & archive
        updated = journal.update_journal_entry(
            e2.id,
            JournalEntryUpdate(is_archived=True, tags=["archived-log"]),
            self.db,
        )
        self.assertTrue(updated.is_archived)
        self.assertEqual(updated.tags, ["archived-log"])

        active_entries = journal.list_journal_entries(db=self.db)
        self.assertEqual([e.id for e in active_entries], [e1.id])

        archived_entries = journal.list_journal_entries(db=self.db, archived_only=True)
        self.assertEqual([e.id for e in archived_entries], [e2.id])

        # Delete
        journal.delete_journal_entry(e2.id, self.db)
        with self.assertRaises(HTTPException) as ctx:
            journal.get_journal_entry(e2.id, self.db)
        self.assertEqual(ctx.exception.status_code, 404)

    def test_carry_over_daily_checkin_and_dashboard_integration(self) -> None:
        today = date(2026, 12, 14)

        # Carrying over a non-existent check-in returns 404
        with self.assertRaises(HTTPException) as missing_ctx:
            journal.carry_over_checkin(
                JournalCarryOverRequest(target_date=today),
                self.db,
            )
        self.assertEqual(missing_ctx.exception.status_code, 404)

        # Create empty check-in -> 400
        daily.upsert_today_checkin(
            DailyCheckinUpsert(),
            target_date=today,
            db=self.db,
        )
        with self.assertRaises(HTTPException) as empty_ctx:
            journal.carry_over_checkin(
                JournalCarryOverRequest(target_date=today),
                self.db,
            )
        self.assertEqual(empty_ctx.exception.status_code, 400)

        # Populate check-in and carry over
        daily.upsert_today_checkin(
            DailyCheckinUpsert(
                top_priority="Ship Journal & Notes module",
                priority_completed=True,
                energy_level=4,
                mood="Focused",
                reflection="Completed backend, migrations, and Markdown editor.",
            ),
            target_date=today,
            db=self.db,
        )
        carried = journal.carry_over_checkin(
            JournalCarryOverRequest(target_date=today),
            self.db,
        )
        self.assertEqual(carried.entry_type, "reflection")
        self.assertEqual(carried.source_checkin_date, today)
        self.assertIn("daily-checkin", carried.tags)
        self.assertIn("Ship Journal & Notes module", carried.content)
        self.assertIn("Completed backend, migrations, and Markdown editor.", carried.content)

        # Re-carrying over updates the same synced entry rather than duplicating
        daily.upsert_today_checkin(
            DailyCheckinUpsert(
                top_priority="Ship Journal & Notes module",
                priority_completed=True,
                energy_level=5,
                mood="Energized",
                reflection="All tests green.",
            ),
            target_date=today,
            db=self.db,
        )
        carried_again = journal.carry_over_checkin(
            JournalCarryOverRequest(target_date=today),
            self.db,
        )
        self.assertEqual(carried_again.id, carried.id)
        self.assertIn("All tests green.", carried_again.content)
        self.assertEqual(carried_again.mood, "Energized")

        # Dashboard integration check
        overview = dashboard.read_dashboard_overview(target_date=today, db=self.db)
        self.assertEqual(overview.journal_metrics.total_entries, 1)
        self.assertEqual(overview.journal_metrics.entries_this_week, 1)
        self.assertEqual(overview.journal_metrics.unique_tags_count, 1)
        self.assertEqual(len(overview.recent_journal_entries), 1)
        self.assertEqual(overview.recent_journal_entries[0].id, carried.id)

        journal_mod = next(m for m in overview.modules if m.id == "journal")
        self.assertEqual(journal_mod.status, "active")
        self.assertEqual(journal_mod.route, "/journal")
        self.assertEqual(journal_mod.count_label, "1 entries")
