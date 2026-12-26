"""Vues documents officiels, blocage impayé côté serveur et vérification publique par empreinte QR."""
import secrets
import time

from django.db import transaction
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle

from api.mixins import TenantScopedViewSetMixin
from documents.models import DocumentOfficielEmis, JournalVerificationDocument
from documents.serializers import DocumentOfficielSerializer
from scolarite.views import _verifier_abonnement_et_quota_apprenants
from securite.services import enregistrer_audit


class VerifDocumentThrottle(AnonRateThrottle):
    scope = "document_verify"


class DocumentOfficielViewSet(TenantScopedViewSetMixin):
    queryset = DocumentOfficielEmis.objects.all()
    serializer_class = DocumentOfficielSerializer
    permission_lecture = "documents:voir"
    permission_ecriture = "documents:emettre"
    cloisonner_par_apprenant = True

    @transaction.atomic
    def perform_create(self, serializer):
        etab = self._etablissement_courant
        _verifier_abonnement_et_quota_apprenants(etab, verifier_quota=False)

        apprenant = serializer.validated_data["id_apprenant"]
        solde = max(0.0, float(apprenant.total_du_htg) - float(apprenant.total_paye_htg))
        if etab.bloquer_documents_si_impaye and solde > 0.01:
            raise ValidationError(
                {
                    "detail": (
                        f"Délivrance bloquée : solde scolarité impayé ({solde:.2f}) pour {apprenant.matricule}."
                    )
                }
            )

        numero_doc = f"DOC-{etab.code}-{int(time.time() * 1000) % 1000000:06d}"
        empreinte = f"{etab.code_pays}-{etab.code}-{secrets.token_hex(4).upper()}"
        doc = serializer.save(
            id_etablissement=etab,
            numero_document=numero_doc,
            emis_par=getattr(self.request.user, "nom_complet", self.request.user.courriel),
            empreinte_verification=empreinte,
        )
        enregistrer_audit(
            etablissement_id=etab.id,
            utilisateur=self.request.user,
            role="documents:emettre",
            action=f"Émission {doc.type_document} ({doc.numero_document})",
            cible=apprenant.matricule,
            categorie="DOCUMENT",
        )


def _ip_client_verif(request) -> str | None:
    transmis = request.META.get("HTTP_X_FORWARDED_FOR", "")
    if transmis:
        return transmis.split(",")[0].strip()[:45] or None
    ip = str(request.META.get("REMOTE_ADDR") or "").strip()
    return ip[:45] if ip else None


@api_view(["GET"])
@permission_classes([AllowAny])
@throttle_classes([VerifDocumentThrottle])
def verifier_document_public_vue(request):
    empreinte = str(request.query_params.get("empreinte") or "").strip().upper()
    if not empreinte:
        return Response({"detail": "Empreinte de vérification requise."}, status=status.HTTP_400_BAD_REQUEST)

    doc = (
        DocumentOfficielEmis.objects.select_related("id_etablissement")
        .filter(empreinte_verification__iexact=empreinte)
        .first()
    )
    ip = _ip_client_verif(request)
    if not doc or getattr(doc.id_etablissement, "est_supprime", False):
        JournalVerificationDocument.objects.create(
            empreinte_saisie=empreinte[:120],
            document=None,
            valide=False,
            adresse_ip=ip,
        )
        return Response({"valide": False}, status=status.HTTP_404_NOT_FOUND)

    JournalVerificationDocument.objects.create(
        empreinte_saisie=empreinte[:120],
        document=doc,
        valide=True,
        adresse_ip=ip,
    )
    verifications_totales = JournalVerificationDocument.objects.filter(document=doc, valide=True).count()

    return Response(
        {
            "valide": True,
            "numero_document": doc.numero_document,
            "type_document": doc.type_document,
            "emis_le": doc.emis_le,
            "etablissement": doc.id_etablissement.nom,
            "autorite_tutelle": doc.id_etablissement.autorite_tutelle,
            "code_pays": doc.id_etablissement.code_pays,
            "verifications_totales": verifications_totales,
        }
    )
