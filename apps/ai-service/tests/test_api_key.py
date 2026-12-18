import unittest
from secrets import token_hex
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.main import app


class ApiKeyTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.addCleanup(self.client.close)
        self.key = token_hex(32)
        self.enterContext(patch("app.main.AI_INTERNAL_API_KEY", self.key))

    def test_health_is_public_and_all_other_routes_require_a_key(self):
        self.assertEqual(self.client.get("/health").status_code, 200)
        for path in ("/docs", "/redoc", "/openapi.json"):
            with self.subTest(path=path):
                self.assertEqual(self.client.get(path).status_code, 401)
        for path in ("/classify", "/sentiment", "/chat"):
            for headers in ({}, {"X-API-Key": "invalid"}):
                with self.subTest(path=path, headers=headers):
                    response = self.client.post(path, json={}, headers=headers)
                    self.assertEqual(response.status_code, 401)
                    self.assertEqual(response.json()["error"]["code"], "UNAUTHORIZED")
            with self.subTest(path=path):
                response = self.client.post(path, json={}, headers={"X-API-Key": self.key})
                self.assertEqual(response.status_code, 422)
        for headers in ({}, {"X-API-Key": "invalid"}):
            with self.subTest(path="/v1/forecast", headers=headers):
                response = self.client.get("/v1/forecast", headers=headers)
                self.assertEqual(response.status_code, 401)
                self.assertEqual(response.json()["error"]["code"], "UNAUTHORIZED")
        response = self.client.get("/v1/forecast?tanggal=invalid", headers={"X-API-Key": self.key})
        self.assertEqual(response.status_code, 422)

    def test_missing_configuration_keeps_inference_closed(self):
        with patch("app.main.AI_INTERNAL_API_KEY", None):
            response = self.client.post("/chat", json={}, headers={"X-API-Key": self.key})
            self.assertEqual(response.status_code, 503)
            self.assertEqual(response.json()["error"]["code"], "SERVICE_UNAVAILABLE")
            self.assertEqual(self.client.get("/health").status_code, 200)
