"""Vues documents officiels et endpoint public de vérification par empreinte QR."""
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from api.mixins import TenantScopedViewSetMixin
from documents.models import DocumentOfficielEmis
from documents.serializers import DocumentOfficielSerializer


class DocumentOfficielViewSet(TenantScopedViewSetMixin):
    queryset = DocumentOfficielEmis.objects.all()
    serializer_class = DocumentOfficielSerializer
    permission_lecture = "documents:voir"
    permission_ecriture = "documents:emettre"


@api_view(["GET"])
@permission_classes([AllowAny])
def verifier_document_public_vue(request):
    empreinte = str(request.query_params.get("empreinte") or "").strip()
    if not empreinte:
        return Response({"detail": "Empreinte de vérification requise."}, status=status.HTTP_400_BAD_REQUEST)

    doc = (
        DocumentOfficielEmis.objects.select_related("id_etablissement")
        .filter(empreinte_verification=empreinte)
        .first()
    )
    if not doc:
        return Response({"valide": False}, status=status.HTTP_404_NOT_FOUND)

    return Response(
        {
            "valide": True,
            "numero_document": doc.numero_document,
            "type_document": doc.type_document,
            "emis_le": doc.emis_le,
            "etablissement": doc.id_etablissement.nom,
            "autorite_tutelle": doc.id_etablissement.autorite_tutelle,
        }
    )
