"""Sérialiseur DocumentOfficielEmis."""
from rest_framework import serializers

from documents.models import DocumentOfficielEmis


class DocumentOfficielSerializer(serializers.ModelSerializer):
    class Meta:
        model = DocumentOfficielEmis
        fields = "__all__"
        read_only_fields = ["id_etablissement"]
