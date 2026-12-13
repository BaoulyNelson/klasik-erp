"""ViewSets sécurité : journal d'audit (lecture seule), RGPD, importations et fichiers multi-tenant."""
import re
from pathlib import Path

from django.http import FileResponse
from django.utils.text import get_valid_filename
from rest_framework import status
from rest_framework.decorators import api_view, parser_classes, permission_classes
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from api.mixins import TenantScopedViewSetMixin
from api.permissions import (
    obtenir_session_support_active,
    utilisateur_a_permission_etablissement,
)
from comptes.models import AffiliationEtablissement
from etablissements.models import Etablissement
from securite.models import (
    ConsentementRgpd,
    DemandeRgpd,
    EntreeJournalAudit,
    FichierTeleverse,
    LotImportation,
)
from securite.serializers import (
    ConsentementRgpdSerializer,
    DemandeRgpdSerializer,
    EntreeJournalAuditSerializer,
    FichierTeleverseSerializer,
    LotImportationSerializer,
)
from securite.services import enregistrer_audit

TAILLE_MAX_FICHIER_OCTETS = 25 * 1024 * 1024  # 25 Mio
MOTIF_MIME_VALIDE = re.compile(r"^[\w.+-]+/[\w.+-]+$")
EXTENSIONS_INTERDITES = {
    ".html",
    ".htm",
    ".xhtml",
    ".svg",
    ".js",
    ".mjs",
    ".php",
    ".py",
    ".sh",
    ".bat",
    ".cmd",
    ".exe",
    ".dll",
    ".msi",
}
MIMES_APERCU_SURS = {
    "application/pdf",
    "image/png",
    "image/jpeg",
    "image/webp",
    "image/gif",
    "text/plain",
}
PERMISSIONS_TELEVERSEMENT_FICHIER = (
    "pedagogie:noter",
    "documents:emettre",
    "apprenants:gerer",
    "parametres:gerer",
    "admissions:gerer",
    "actualites:gerer",
    "services:gerer",
    "bibliotheque_materiels:gerer",
    "portail:apprenant",
)


class JournalAuditViewSet(TenantScopedViewSetMixin):
    queryset = EntreeJournalAudit.objects.all().order_by("-horodatage")
    serializer_class = EntreeJournalAuditSerializer
    permission_lecture = "audit:voir"
    permission_ecriture = "audit:voir"
    http_method_names = ["get", "head", "options"]


class ConsentementRgpdViewSet(TenantScopedViewSetMixin):
    queryset = ConsentementRgpd.objects.all()
    serializer_class = ConsentementRgpdSerializer
    permission_lecture = "rgpd:gerer"
    permission_ecriture = "rgpd:gerer"


class DemandeRgpdViewSet(TenantScopedViewSetMixin):
    queryset = DemandeRgpd.objects.all()
    serializer_class = DemandeRgpdSerializer
    permission_lecture = "rgpd:gerer"
    permission_ecriture = "rgpd:gerer"


class LotImportationViewSet(TenantScopedViewSetMixin):
    queryset = LotImportation.objects.all().order_by("-importe_le")
    serializer_class = LotImportationSerializer
    permission_lecture = "importations:gerer"
    permission_ecriture = "importations:gerer"


@api_view(["POST"])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser])
def televerser_fichier_tenant_vue(request, id_etablissement: str):
    etab = Etablissement.objects.filter(id=id_etablissement).first()
    if not etab:
        return Response({"detail": "Établissement introuvable."}, status=status.HTTP_404_NOT_FOUND)

    if etab.statut == "SUSPENDU" and not getattr(request.user, "est_super_admin_plateforme", False):
        return Response(
            {"detail": "Cet établissement est actuellement suspendu."},
            status=status.HTTP_403_FORBIDDEN,
        )

    autorise = any(
        utilisateur_a_permission_etablissement(request.user, id_etablissement, perm)
        for perm in PERMISSIONS_TELEVERSEMENT_FICHIER
    )
    if not autorise:
        return Response(
            {"detail": "Vous n'êtes pas autorisé à téléverser des fichiers dans cet établissement."},
            status=status.HTTP_403_FORBIDDEN,
        )

    fichier_brut = request.FILES.get("fichier") or request.FILES.get("file")
    if fichier_brut is None:
        return Response(
            {"detail": "Aucun fichier fourni (champ multipart 'fichier' requis)."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if getattr(fichier_brut, "size", 0) <= 0:
        return Response({"detail": "Le fichier est vide."}, status=status.HTTP_400_BAD_REQUEST)

    if fichier_brut.size > TAILLE_MAX_FICHIER_OCTETS:
        return Response(
            {"detail": "Le fichier dépasse la limite maximale autorisée de 25 Mo."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    nom_brut = Path(str(getattr(fichier_brut, "name", "document"))).name
    suffixe = Path(nom_brut).suffix.lower()
    if suffixe in EXTENSIONS_INTERDITES:
        return Response(
            {"detail": f"Extension de fichier interdite pour raisons de sécurité ({suffixe})."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    nom_sain = get_valid_filename(nom_brut)[:200] or "document"
    type_mime = str(getattr(fichier_brut, "content_type", "") or "").strip().lower()
    if (
        not MOTIF_MIME_VALIDE.match(type_mime)
        or type_mime in {"text/html", "application/xhtml+xml", "image/svg+xml"}
    ):
        type_mime = "application/octet-stream"

    fichier_brut.name = nom_sain
    enregistrement = FichierTeleverse.objects.create(
        id_etablissement=etab,
        proprietaire=request.user,
        fichier=fichier_brut,
        nom_fichier=nom_sain,
        type_mime=type_mime,
        taille_octets=fichier_brut.size,
    )

    enregistrer_audit(
        etablissement_id=etab.id,
        utilisateur=request.user,
        role="document",
        action=f"Téléversement fichier ({nom_sain})",
        cible=str(enregistrement.id),
        categorie="DOCUMENT",
    )

    return Response(
        FichierTeleverseSerializer(enregistrement).data,
        status=status.HTTP_201_CREATED,
    )


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def telecharger_fichier_tenant_vue(request, id_fichier):
    enregistrement = (
        FichierTeleverse.objects.select_related("id_etablissement")
        .filter(id=id_fichier)
        .first()
    )
    if not enregistrement:
        return Response({"detail": "Fichier introuvable."}, status=status.HTTP_404_NOT_FOUND)

    utilisateur = request.user
    est_affilie = AffiliationEtablissement.objects.filter(
        utilisateur=utilisateur,
        etablissement_id=enregistrement.id_etablissement_id,
    ).exists()
    est_support = obtenir_session_support_active(
        utilisateur, enregistrement.id_etablissement_id
    ) is not None
    if enregistrement.id_etablissement.statut == "SUSPENDU" and not est_support:
        return Response({"detail": "Fichier introuvable."}, status=status.HTTP_404_NOT_FOUND)
    if not est_affilie and enregistrement.proprietaire_id != utilisateur.id and not est_support:
        return Response({"detail": "Fichier introuvable."}, status=status.HTTP_404_NOT_FOUND)

    if not enregistrement.fichier or not enregistrement.fichier.storage.exists(
        enregistrement.fichier.name
    ):
        return Response({"detail": "Fichier absent du stockage."}, status=status.HTTP_404_NOT_FOUND)

    apercu = str(request.query_params.get("apercu") or "").strip().lower() in {"1", "true", "oui"}
    type_mime = enregistrement.type_mime or "application/octet-stream"
    as_attachment = not (apercu and type_mime in MIMES_APERCU_SURS)

    reponse = FileResponse(
        enregistrement.fichier.open("rb"),
        content_type=type_mime,
        as_attachment=as_attachment,
        filename=enregistrement.nom_fichier or "document",
    )
    reponse["X-Content-Type-Options"] = "nosniff"
    reponse["Cache-Control"] = "private, no-store"
    return reponse
