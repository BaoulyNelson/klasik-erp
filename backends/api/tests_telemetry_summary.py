import hashlib
from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.db import DatabaseError
from django.test import TestCase, override_settings
from django.utils import timezone

from etablissements.models import Etablissement, PaiementSaas

from api.telemetry_summary import telemetry_summary

TOKEN = "test-telemetry-token"
TOKEN_HASH = hashlib.sha256(TOKEN.encode("utf-8")).hexdigest()
ENDPOINT = "/api/superadmin/telemetry/summary/"


class TelemetrySummaryTests(TestCase):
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

    def test_reports_database_backed_business_metrics(self):
        now = timezone.now()
        today = timezone.localdate(now)

        def create_tenant(identifier, **extra_fields):
            return Etablissement.objects.create(
                id=identifier,
                code=identifier.upper(),
                nom=f"Établissement {identifier}",
                nom_court=identifier,
                type="SCOLAIRE",
                code_pays="HT",
                nom_pays="Haïti",
                ville="Port-au-Prince",
                adresse="Rue de test",
                telephone="00000000",
                courriel=f"{identifier}@example.com",
                annee_academique="2025-2026",
                libelle_periode_courante="Période 1",
                nom_direction="Direction",
                code_sceau="sceau-test",
                services_actifs={},
                **extra_fields,
            )

        paid = create_tenant(
            "paid",
            offre_saas="Essentiel",
            statut_abonnement_saas="PAYE",
            date_expiration_abonnement=today + timedelta(days=30),
        )
        create_tenant(
            "trial",
            statut_abonnement_saas="ESSAI_14J",
            date_fin_essai_saas=today + timedelta(days=3),
        )
        create_tenant("free", statut_abonnement_saas="GRATUIT")
        create_tenant(
            "suspended",
            statut="SUSPENDU",
            statut_abonnement_saas="EN_ATTENTE_PAIEMENT",
        )
        overdue = create_tenant(
            "overdue",
            statut_abonnement_saas="EN_ATTENTE_PAIEMENT",
            date_expiration_abonnement=today - timedelta(days=1),
        )
        PaiementSaas.objects.create(
            id="payment-valid",
            id_etablissement=paid,
            offre_saas="Essentiel",
            moyen_paiement_saas="test",
            reference_paiement="reference-valid",
            montant_usd_net=12.34,
            statut="VALIDE",
            traite_le=now - timedelta(days=2),
        )
        PaiementSaas.objects.create(
            id="payment-pending",
            id_etablissement=overdue,
            offre_saas="Essentiel",
            moyen_paiement_saas="test",
            reference_paiement="reference-pending",
            statut="EN_ATTENTE",
        )
        user = get_user_model().objects.create_user(
            courriel="telemetry@example.com",
            password="test-password",
            nom_complet="Telemetry User",
            double_facteur_actif=True,
        )
        user.last_login = now
        user.derniere_activite_le = now
        user.save(update_fields=["last_login", "derniere_activite_le"])

        response = self.client.get(
            ENDPOINT,
            HTTP_AUTHORIZATION=f"Bearer {TOKEN}",
        )
        data = response.json()

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            data["capabilities"],
            ["health", "tenants", "subscriptions", "users"],
        )
        self.assertEqual(
            data["tenants"],
            {
                "total": 5,
                "active": 4,
                "trial": 1,
                "suspended": 1,
                "free": 1,
                "created_last_30d": 5,
            },
        )
        self.assertEqual(data["subscriptions"]["paid_active"], 1)
        self.assertEqual(data["subscriptions"]["trials_running"], 1)
        self.assertEqual(data["subscriptions"]["trials_expiring_7d"], 1)
        self.assertEqual(data["subscriptions"]["pending_payments"], 1)
        self.assertEqual(data["subscriptions"]["overdue"], 1)
        self.assertEqual(
            data["subscriptions"]["mrr"],
            [{"currency": "USD", "amount_minor": 7900}],
        )
        self.assertEqual(
            data["subscriptions"]["collected_last_30d"],
            [{"currency": "USD", "amount_minor": 1234}],
        )
        self.assertEqual(data["users"]["total"], 1)
        self.assertEqual(data["users"]["active_30d"], 1)
        self.assertEqual(data["users"]["mfa_adoption_pct"], 100)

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
