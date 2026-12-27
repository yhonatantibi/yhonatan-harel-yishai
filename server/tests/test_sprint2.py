import unittest
from datetime import datetime, timezone
import os
from unittest.mock import patch

os.environ.setdefault("SUPABASE_URL", "https://example.invalid")
os.environ.setdefault("SUPABASE_KEY", "sb_secret_unit_test")
from fastapi.testclient import TestClient
import main


class AccessAndDisplayTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(main.app, base_url="https://testserver")
        self.db = self.enterContext(patch.object(main, "supabase"))

    def test_public_board_and_private_management(self):
        self.db.table.return_value.select.return_value.eq.return_value.execute.return_value.data = []
        self.assertEqual(self.client.get("/api/synagogue").status_code, 200)
        for path in ["/api/session", "/api/prayers", "/api/events"]:
            with self.subTest(path=path):
                self.assertEqual(self.client.get(path).status_code, 401)
        body = {"name":"Morning", "starts_at":"07:00", "weekdays":[1]}
        self.assertEqual(self.client.put("/api/prayers/1", json=body).status_code, 401)

    def test_rabbi_permissions(self):
        user = {"role":"rabbi", "email":"rabbi@example.invalid", "user_id":1}
        with patch.dict(main.app.dependency_overrides, {main.require_staff:lambda: user}):
            self.assertEqual(self.client.get("/api/prayers").status_code, 403)
            self.assertEqual(self.client.get("/api/session").json()["role"], "rabbi")
            update = self.db.table.return_value.update
            update.return_value.eq.return_value.execute.return_value.data = [{"id":1}]
            self.assertEqual(self.client.put("/api/admin/notices",json={"ticker":"Hello","urgent":""}).status_code,200)
            update.assert_called_once_with({"ticker":"Hello","urgent":""})

    def test_location_validation(self):
        valid = {"name":"Community", "timezone":"Asia/Jerusalem", "latitude":31.78, "longitude":35.22}
        with patch.dict(main.app.dependency_overrides, {main.require_gabbai:lambda: {}}):
            for change in [{"latitude":100},{"longitude":181},{"timezone":"invalid/zone"},{"logo":"file:///test"}]:
                self.assertEqual(self.client.put("/api/admin/settings",json={**valid,**change}).status_code,422)
            self.db.table.return_value.update.return_value.eq.return_value.execute.return_value.data = [valid]
            self.assertEqual(self.client.put("/api/admin/settings",json=valid).json()["latitude"],31.78)

    def test_session_lifecycle(self):
        account={"user_id":7,"email":"test@example.invalid","role":"gabbai"}
        sessions=self.db.table.return_value
        with patch.object(main, "authenticate", return_value=account), patch.dict(main.os.environ,{"COOKIE_SECURE":"1"}):
            response=self.client.post("/api/login",json={"email":account["email"],"password":"sample"})
        self.assertEqual(response.json(),account)
        self.assertIn("HttpOnly",response.headers["set-cookie"])
        self.assertIn("Secure",response.headers["set-cookie"])
        stored=sessions.insert.call_args.args[0]
        raw=self.client.cookies.get(main.SESSION_COOKIE)
        self.assertEqual(stored["token_hash"],main.token_hash(raw))
        self.assertGreater(datetime.fromisoformat(stored["expires_at"]),datetime.now(timezone.utc))
        session_query=sessions.select.return_value.eq.return_value.gt
        session_query.return_value.execute.return_value.data=[{"users":{"id":7,"email":account["email"],"staff_role":"gabbai"}}]
        self.assertEqual(self.client.get("/api/session").json(),account)
        session_query.return_value.execute.return_value.data=[]
        self.assertEqual(self.client.get("/api/session").status_code,401)
        self.assertEqual(self.client.post("/api/logout").status_code,200)
        sessions.delete.return_value.eq.assert_called_with("token_hash",main.token_hash(raw))
        self.assertIsNone(self.client.cookies.get(main.SESSION_COOKIE))

