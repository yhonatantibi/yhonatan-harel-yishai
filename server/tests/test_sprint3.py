import os
import unittest
from datetime import date
from types import SimpleNamespace
from unittest.mock import Mock, patch

os.environ.setdefault("SUPABASE_URL", "https://example.invalid")
os.environ.setdefault("SUPABASE_KEY", "sb_secret_unit_test")
from fastapi.testclient import TestClient
import main


RABBI = {"role":"rabbi","user_id":7,"email":"rabbi@example.invalid"}
GABBAI = {"role":"gabbai","user_id":8,"email":"gabbai@example.invalid"}
LESSON = {"title":" Torah ", "speaker":" Rabbi ", "schedule_type":"weekly", "weekdays":[7,1,1],
          "starts_at":"09:00", "location":"Hall"}
REQUEST = {"name":"Event","event_date":"2026-12-31","starts_at":"10:00","requester_name":"Member","description":"Public description"}


class Sprint3Tests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(main.app, base_url="https://testserver")
        self.db = self.enterContext(patch.object(main, "supabase"))
        self.enterContext(patch.object(main, "local_today", return_value=date(2026,12,30)))
        self.q = Mock()
        self.db.table.return_value = self.q
        for method in ("select","eq","order","or_","gte","insert","update","delete"):
            getattr(self.q, method).return_value = self.q
        self.q.execute.return_value = SimpleNamespace(data=[{"id":1}])

    def role(self, user):
        return patch.dict(main.app.dependency_overrides, {main.require_staff:lambda:user})

    def test_role_matrix(self):
        self.assertEqual(self.client.get("/api/lessons").status_code,401)
        self.assertEqual(self.client.get("/api/admin/community/requests").status_code,401)
        with self.role(RABBI):
            self.assertEqual(self.client.get("/api/prayers").status_code,403)
            self.assertEqual(self.client.get("/api/events").status_code,403)
            self.assertEqual(self.client.get("/api/admin/community/requests").status_code,403)
            self.assertEqual(self.client.put("/api/admin/community/requests/1",json={"decision":"approved"}).status_code,403)
            self.assertEqual(self.client.get("/api/lessons").status_code,200)
        with self.role(GABBAI):
            self.assertEqual(self.client.get("/api/lessons").status_code,403)
            self.assertEqual(self.client.post("/api/lessons",json=LESSON).status_code,403)
            self.assertEqual(self.client.put("/api/lessons/1",json=LESSON).status_code,403)
            self.assertEqual(self.client.delete("/api/lessons/1").status_code,403)
            self.assertEqual(self.client.get("/api/admin/community/requests").status_code,200)

    def test_lesson_create_edit_cancel_and_delete_scope(self):
        with self.role(RABBI):
            self.assertEqual(self.client.post("/api/lessons",json={**LESSON,"created_by":999}).status_code,201)
            values=self.q.insert.call_args.args[0]
            self.assertEqual((values["title"],values["speaker"],values["weekdays"],values["created_by"]),
                             ("Torah","Rabbi",[1,7],7))
            self.assertEqual(self.client.put("/api/lessons/1",json={**LESSON,"is_active":False}).status_code,200)
            self.assertFalse(self.q.update.call_args.args[0]["is_active"])
            self.q.eq.assert_called_with("created_by",7)
            self.assertEqual(self.client.delete("/api/lessons/1").status_code,200)
            self.q.eq.assert_called_with("created_by",7)
            self.q.execute.return_value.data=[]
            self.assertEqual(self.client.put("/api/lessons/999",json=LESSON).status_code,404)
            self.assertEqual(self.client.delete("/api/lessons/999").status_code,404)

    def test_lesson_input_and_day_filter(self):
        with self.role(RABBI):
            for change in [{"title":" "},{"speaker":" "},{"weekdays":[]},{"weekdays":[8]},
                           {"starts_at":"09:00+02:00"},{"schedule_type":"one_time"},
                           {"image_url":"http://example.invalid"}]:
                with self.subTest(change=change):
                    self.assertEqual(self.client.post("/api/lessons",json={**LESSON,**change}).status_code,422)
            self.assertEqual(self.client.post("/api/lessons",json={**LESSON,"schedule_type":"one_time",
                "one_time_date":"2026-12-30","weekdays":[]}).status_code,201)
        result=self.client.get("/api/board/lessons")
        self.assertEqual(result.json()["date"],"2026-12-30")
        self.q.eq.assert_called_with("is_active",True)
        self.q.or_.assert_called_once_with("and(schedule_type.eq.one_time,one_time_date.eq.2026-12-30),and(schedule_type.eq.weekly,weekdays.cs.{3})")
        self.assertNotIn("created_by",self.q.select.call_args.args[0])

    def test_request_validation_and_private_receipt(self):
        for change in [{"name":" "},{"requester_name":" "},{"event_date":"2026-12-29"},{"starts_at":""},{"description":"x"*1001}]:
            with self.subTest(change=change):
                self.assertEqual(self.client.post("/api/community/requests",json={**REQUEST,**change}).status_code,422)
        result=self.client.post("/api/community/requests",json={**REQUEST,"status":"approved","kind":"institutional"})
        self.assertEqual(result.status_code,201)
        self.assertEqual(result.json()["status"],"pending")
        self.assertEqual(result.headers["cache-control"],"no-store")
        stored=self.q.insert.call_args.args[0]
        self.assertEqual((stored["status"],stored["kind"]),("pending","community"))
        token=result.json()["token"]
        self.assertEqual(stored["request_token_hash"],main.token_hash(token))
        self.assertNotEqual(stored["request_token_hash"],token)
        self.q.execute.return_value.data=[{"name":"Event","status":"pending","rejection_reason":None}]
        status=self.client.post("/api/community/status",json={"token":token})
        self.assertEqual(status.json()["status"],"pending")
        self.assertNotIn("requester_name",self.q.select.call_args.args[0])
        self.q.eq.assert_called_with("request_token_hash",main.token_hash(token))
        self.q.execute.return_value.data=[]
        self.assertEqual(self.client.post("/api/community/status",json={"token":"a"*43}).status_code,404)

    def test_decision_is_conditional_and_public_fields_safe(self):
        with self.role(GABBAI):
            self.assertEqual(self.client.put("/api/admin/community/requests/1",json={"decision":"rejected","reason":" "}).status_code,422)
            self.assertEqual(self.client.put("/api/admin/community/requests/1",json={"decision":"rejected","reason":" Busy "}).status_code,200)
            self.assertEqual(self.q.update.call_args.args[0]["rejection_reason"],"Busy")
            self.q.eq.assert_called_with("status","pending")
            self.assertEqual(self.client.put("/api/admin/community/requests/2",json={"decision":"approved"}).status_code,200)
            self.assertEqual(self.q.update.call_args.args[0]["status"],"approved")
            self.q.gte.assert_called_with("event_date","2026-12-30")
            self.q.execute.return_value.data=[]
            self.assertEqual(self.client.put("/api/admin/community/requests/2",json={"decision":"approved"}).status_code,409)
        self.client.get("/api/board/events")
        self.q.eq.assert_called_with("status","approved")
        fields=self.q.select.call_args.args[0]
        for private in ["requester_name","request_token_hash","rejection_reason","decided_by"]:
            self.assertNotIn(private,fields)
