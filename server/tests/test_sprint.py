import os
import unittest
from datetime import date
from types import SimpleNamespace
from unittest.mock import Mock, patch

os.environ.setdefault("SUPABASE_URL", "https://example.invalid")
os.environ.setdefault("SUPABASE_KEY", "sb_secret_unit_test")

from fastapi import HTTPException
import main


class SprintTests(unittest.TestCase):
    def setUp(self):
        self.db = self.enterContext(patch.object(main, "supabase"))
        self.query = Mock()
        self.db.table.return_value = self.query
        for method in ("select", "eq", "gte", "order", "contains", "insert", "update", "delete"):
            getattr(self.query, method).return_value = self.query
        self.row = {"id": 5, "name": "Sample"}
        self.query.execute.return_value = SimpleNamespace(data=[self.row])
        self.prayer = main.PrayerInput(name=" Sample ", starts_at="07:00", weekdays=[7, 1, 1])
        self.event = main.EventInput(name=" Sample ", event_date="2026-12-17", starts_at="12:30")

    def test_prayer_writes(self):
        self.assertEqual(main.add_prayer(self.prayer), self.row)
        self.query.insert.assert_called_once_with(dict(name="Sample", starts_at="07:00:00", weekdays=[1, 7], location=None))
        self.assertEqual(main.edit_prayer(5, self.prayer), self.row)
        self.query.eq.assert_called_with("id", 5)
        self.assertEqual(main.delete_prayer(5), self.row)
        self.query.delete.assert_called_once()

    def test_reject_bad_schedule(self):
        for days in ([], [0], [8]):
            with self.subTest(days=days), self.assertRaises(HTTPException) as caught:
                main.prayer_values(self.prayer.model_copy(update={"weekdays": days}))
            self.assertEqual(caught.exception.status_code, 422)

    def test_institutional_event_writes(self):
        self.assertEqual(main.add_event(self.event), self.row)
        inserted = self.query.insert.call_args.args[0]
        self.assertEqual((inserted["kind"], inserted["status"]), ("institutional", "approved"))
        self.assertEqual(main.edit_event(5, self.event), self.row)
        self.assertEqual(main.delete_event(5), self.row)
        self.assertIn((("kind", "institutional"),), self.query.eq.call_args_list)
        with self.assertRaises(HTTPException):
            self.event.model_copy(update={"name": " "}).values()

    def test_missing_record(self):
        self.query.execute.return_value = SimpleNamespace(data=[])
        with self.assertRaises(HTTPException) as caught:
            main.delete_event(999)
        self.assertEqual(caught.exception.status_code, 404)

    def test_lists_and_public_filters(self):
        self.assertEqual(main.list_prayers(), [self.row])
        self.assertEqual(main.institutional_events(), [self.row])
        with patch.object(main, "local_today", return_value=date(2026, 12, 17)):
            self.assertEqual(main.todays_prayers(), {"date": "2026-12-17", "rows": [self.row]})
            self.query.contains.assert_called_once_with("weekdays", ["4"])
            self.assertEqual(main.published_events(), [self.row])
            self.query.eq.assert_called_with("status", "approved")
            self.query.gte.assert_called_once_with("event_date", "2026-12-17")

    def test_login_and_registration(self):
        credentials = main.UserCredentials(email="sample@example.invalid", password="sample")
        self.query.execute.return_value = SimpleNamespace(data=[])
        with self.assertRaises(HTTPException):
            main.authenticate(credentials)
        main.register(credentials)
        stored = self.query.insert.call_args.args[0]
        self.query.execute.return_value = SimpleNamespace(data=[dict(id=1, staff_role="gabbai", **stored)])
        self.assertEqual(main.authenticate(credentials)["user_id"], 1)
        with self.assertRaises(HTTPException):
            main.register(credentials)
        with self.assertRaises(HTTPException):
            main.authenticate(credentials.model_copy(update={"password": "incorrect"}))

