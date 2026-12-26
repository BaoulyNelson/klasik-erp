import hashlib
import hmac
import logging
import os
import time
from datetime import datetime, timedelta, timezone

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import DatabaseError, connection
from django.db.models import Count, Q, Sum
from django.http import JsonResponse
from django.utils import timezone as django_timezone
from django.views.decorators.http import require_GET

from etablissements.models import (
    ConfigurationPlateforme,
    Etablissement,
    PaiementSaas,
    tarifs_forfaits_saas_defaut,
)

logger = logging.getLogger(__name__)

PROJECT = {
    "code": "KLASIK-ERP",
    "name": "Klasik ERP",
    "type": "education_erp",
    "environment": "production",
}


def _collect_business_metrics(now):
    month_ago = now - timedelta(days=30)
    today = django_timezone.localdate(now)
    seven_days = today + timedelta(days=7)
    tenants = Etablissement.objects.filter(est_supprime=False)
    paid_tenants = tenants.filter(statut_abonnement_saas="PAYE")
    trials = tenants.filter(statut_abonnement_saas="ESSAI_14J")

    configuration = ConfigurationPlateforme.objects.first()
    tariffs = (
        configuration.tarifs_forfaits_usd
        if configuration and configuration.tarifs_forfaits_usd
        else tarifs_forfaits_saas_defaut()
    )
    mrr_usd = sum(
        float((tariffs.get(tenant["offre_saas"]) or {}).get("prix_mensuel_usd", 0) or 0)
        for tenant in paid_tenants.values("offre_saas")
    )

    collected_usd = PaiementSaas.objects.filter(
        id_etablissement__est_supprime=False,
        statut="VALIDE",
        traite_le__gte=month_ago,
        traite_le__lte=now,
    ).aggregate(total_usd=Sum("montant_usd_net"))["total_usd"] or 0

    user_model = get_user_model()
    users = user_model.objects.all()
    user_counts = users.aggregate(
        total=Count("pk"),
        active_30d=Count(
            "pk",
            filter=Q(
                is_active=True,
                derniere_activite_le__gte=month_ago,
            )
            | Q(is_active=True, last_login__gte=month_ago),
        ),
        mfa_enabled=Count("pk", filter=Q(double_facteur_actif=True)),
    )
    user_counts = {key: value or 0 for key, value in user_counts.items()}
    user_counts["mfa_adoption_pct"] = (
        round(user_counts["mfa_enabled"] * 100 / user_counts["total"], 1)
        if user_counts["total"]
        else 0
    )

    return {
        "tenants": {
            "total": tenants.count(),
            "active": tenants.filter(statut="ACTIF").count(),
            "trial": trials.count(),
            "suspended": tenants.filter(statut="SUSPENDU").count(),
            "free": tenants.filter(statut_abonnement_saas="GRATUIT").count(),
            "created_last_30d": tenants.filter(cree_le__gte=month_ago).count(),
        },
        "subscriptions": {
            "paid_active": paid_tenants.count(),
            "trials_running": trials.filter(
                Q(date_fin_essai_saas__isnull=True) | Q(date_fin_essai_saas__gte=today)
            ).count(),
            "trials_expiring_7d": trials.filter(
                date_fin_essai_saas__gte=today,
                date_fin_essai_saas__lte=seven_days,
            ).count(),
            "pending_payments": PaiementSaas.objects.filter(
                id_etablissement__est_supprime=False,
                statut="EN_ATTENTE",
            ).count(),
            "overdue": tenants.filter(
                statut_abonnement_saas__in=["PAYE", "EN_ATTENTE_PAIEMENT"],
                date_expiration_abonnement__lt=today,
            ).count(),
            "mrr": [{"currency": "USD", "amount_minor": round(mrr_usd * 100)}],
            "collected_last_30d": [
                {"currency": "USD", "amount_minor": round(float(collected_usd) * 100)}
            ],
        },
        "users": user_counts,
    }


@require_GET
def telemetry_summary(request):
    configured_hashes = [
        value.strip().lower()
        for value in getattr(
            settings,
            "TELEMETRY_TOKEN_SHA256",
            os.environ.get("TELEMETRY_TOKEN_SHA256", ""),
        ).split(",")
        if value.strip()
    ]
    if not configured_hashes:
        return JsonResponse({"detail": "Not found."}, status=404)

    scheme, separator, token = request.headers.get("Authorization", "").partition(" ")
    if not separator or scheme.lower() != "bearer" or not token.strip():
        return JsonResponse({"detail": "Authentication credentials were not provided."}, status=401)

    token_hash = hashlib.sha256(token.strip().encode("utf-8")).hexdigest()
    token_matches = False
    for configured_hash in configured_hashes:
        token_matches |= hmac.compare_digest(token_hash, configured_hash)
    if not token_matches:
        return JsonResponse({"detail": "Invalid telemetry token."}, status=401)

    started_at = time.perf_counter()
    database_ok = True
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()
    except DatabaseError:
        database_ok = False
        logger.exception("Telemetry database health check failed.")
    db_latency_ms = round((time.perf_counter() - started_at) * 1000, 2)

    now = django_timezone.now()
    payload = {
        "schema_version": "1.0",
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace(
            "+00:00", "Z"
        ),
        "project": {
            **PROJECT,
            "app_version": os.environ.get("APP_VERSION") or None,
        },
        "capabilities": ["health"],
        "health": {
            "status": "ok" if database_ok else "down",
            "database_ok": database_ok,
            "db_latency_ms": db_latency_ms,
        },
    }
    if database_ok:
        try:
            payload.update(_collect_business_metrics(now))
        except DatabaseError:
            logger.exception("Telemetry business metrics query failed.")
            payload["health"]["status"] = "down"
            payload["health"]["database_ok"] = False
        else:
            payload["capabilities"].extend(["tenants", "subscriptions", "users"])

    response = JsonResponse(payload)
    response["Cache-Control"] = "no-store"
    return response
