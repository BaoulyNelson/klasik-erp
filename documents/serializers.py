"""Sérialiseur DocumentOfficielEmis avec validation cross-tenant et champs générés côté serveur."""
from rest_framework import serializers

from api.mixins import TenantSerializerValidationMixin
from documents.models import DocumentOfficielEmis


class DocumentOfficielSerializer(TenantSerializerValidationMixin, serializers.ModelSerializer):
    class Meta:
        model = DocumentOfficielEmis
        fields = "__all__"
        read_only_fields = [
            "id_etablissement",
            "numero_document",
            "emis_par",
            "empreinte_verification",
        ]
