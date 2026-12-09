"""Sérialiseurs sécurité, audit et RGPD avec validation cross-tenant automatique."""
from rest_framework import serializers

from api.mixins import TenantSerializerValidationMixin
from securite.models import (
    ConsentementRgpd,
    DemandeRgpd,
    EntreeJournalAudit,
    FichierTeleverse,
    LotImportation,
)


class EntreeJournalAuditSerializer(serializers.ModelSerializer):
    class Meta:
        model = EntreeJournalAudit
        fields = "__all__"
        read_only_fields = ["id_etablissement", "horodatage"]


class ConsentementRgpdSerializer(TenantSerializerValidationMixin, serializers.ModelSerializer):
    class Meta:
        model = ConsentementRgpd
        fields = "__all__"
        read_only_fields = ["id_etablissement", "mis_a_jour_le"]


class DemandeRgpdSerializer(TenantSerializerValidationMixin, serializers.ModelSerializer):
    class Meta:
        model = DemandeRgpd
        fields = "__all__"
        read_only_fields = ["id_etablissement"]


class LotImportationSerializer(serializers.ModelSerializer):
    class Meta:
        model = LotImportation
        fields = "__all__"
        read_only_fields = ["id_etablissement", "importe_le"]


class FichierTeleverseSerializer(serializers.ModelSerializer):
    url_telechargement = serializers.SerializerMethodField()

    class Meta:
        model = FichierTeleverse
        fields = [
            "id",
            "id_etablissement",
            "nom_fichier",
            "type_mime",
            "taille_octets",
            "cree_le",
            "url_telechargement",
        ]
        read_only_fields = fields

    def get_url_telechargement(self, obj: FichierTeleverse) -> str:
        return f"/api/fichiers/{obj.id}/"
