"""Sérialiseurs sécurité, audit et RGPD."""
from rest_framework import serializers

from securite.models import ConsentementRgpd, DemandeRgpd, EntreeJournalAudit, LotImportation


class EntreeJournalAuditSerializer(serializers.ModelSerializer):
    class Meta:
        model = EntreeJournalAudit
        fields = "__all__"
        read_only_fields = ["id_etablissement", "horodatage"]


class ConsentementRgpdSerializer(serializers.ModelSerializer):
    class Meta:
        model = ConsentementRgpd
        fields = "__all__"
        read_only_fields = ["id_etablissement", "mis_a_jour_le"]


class DemandeRgpdSerializer(serializers.ModelSerializer):
    class Meta:
        model = DemandeRgpd
        fields = "__all__"
        read_only_fields = ["id_etablissement"]


class LotImportationSerializer(serializers.ModelSerializer):
    class Meta:
        model = LotImportation
        fields = "__all__"
        read_only_fields = ["id_etablissement", "importe_le"]
