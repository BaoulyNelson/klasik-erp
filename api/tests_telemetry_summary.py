import hashlib
from unittest.mock import patch

from django.db import DatabaseError
from django.test import SimpleTestCase, override_settings

from api.telemetry_summary import telemetry_summary

TOKEN = "test-telemetry-token"
TOKEN_HASH = hashlib.sha256(TOKEN.encode("utf-8")).hexdigest()
ENDPOINT = "/api/superadmin/telemetry/summary/"


class TelemetrySummaryTests(SimpleTestCase):
    def setUp(self):
        self.settings_override = override_settings(TELEMETRY_TOKEN_SHA256=TOKEN_HASH)
        self.settings_override.enable()
        self.addCleanup(self.settings_override.disable)

    def test_requires_a_valid_bearer_token(self):
        response = self.client.get(ENDPOINT)
        self.assertEqual(response.status_code, 401)

        response = self.client.get(
            ENDPOINT,
            HTTP_AUTHORIZATION="Bearer wrong-token",
        )
        self.assertEqual(response.status_code, 401)

    def test_returns_hub_schema_for_authenticated_request(self):
        with patch("api.telemetry_summary.connection") as database:
            response = self.client.get(
                ENDPOINT,
                HTTP_AUTHORIZATION=f"Bearer {TOKEN}",
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Content-Type"], "application/json")
        self.assertEqual(response["Cache-Control"], "no-store")
        self.assertEqual(response.json()["schema_version"], "1.0")
        self.assertEqual(response.json()["project"]["code"], "KLASIK-ERP")
        self.assertEqual(response.json()["project"]["type"], "education_erp")
        self.assertTrue(response.json()["health"]["database_ok"])
        self.assertTrue(response.json()["generated_at"].endswith("Z"))

    def test_reports_database_failure_without_leaking_exception(self):
        with patch("api.telemetry_summary.connection") as database:
            database.cursor.side_effect = DatabaseError("database failure")
            response = self.client.get(
                ENDPOINT,
                HTTP_AUTHORIZATION=f"Bearer {TOKEN}",
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["health"]["status"], "down")
        self.assertFalse(response.json()["health"]["database_ok"])
        self.assertNotIn("database failure", response.content.decode())

    def test_returns_not_found_when_token_is_not_configured(self):
        with override_settings(TELEMETRY_TOKEN_SHA256=""):
            response = self.client.get(
                ENDPOINT,
                HTTP_AUTHORIZATION=f"Bearer {TOKEN}",
            )

        self.assertEqual(response.status_code, 404)

    def test_rejects_non_get_requests(self):
        response = self.client.post(ENDPOINT)

        self.assertEqual(response.status_code, 405)
