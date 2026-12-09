"""Sérialiseurs pédagogie avec validation cross-tenant automatique, verrouillage strict et contrôle des notes."""
from rest_framework import serializers

from api.mixins import TenantSerializerValidationMixin
from pedagogie.models import (
    CreneauEmploiDuTemps,
    ElementPedagogique,
    EntreeCahierTextes,
    EvenementCalendrierAcademique,
    NoteEvaluation,
    PresenceEnregistree,
)


class ElementPedagogiqueSerializer(TenantSerializerValidationMixin, serializers.ModelSerializer):
    class Meta:
        model = ElementPedagogique
        fields = "__all__"
        read_only_fields = ["id_etablissement"]


class NoteEvaluationSerializer(TenantSerializerValidationMixin, serializers.ModelSerializer):
    class Meta:
        model = NoteEvaluation
        fields = "__all__"
        read_only_fields = ["id_etablissement", "verrouillee", "enregistree_le"]

    def validate(self, attrs):
        attrs = super().validate(attrs)
        if self.instance and self.instance.verrouillee:
            raise serializers.ValidationError("Cette évaluation est verrouillée et ne peut plus être modifiée.")
        note = attrs.get("note", getattr(self.instance, "note", 0))
        note_max = attrs.get("note_maximale", getattr(self.instance, "note_maximale", 20))
        if float(note_max) <= 0:
            raise serializers.ValidationError({"note_maximale": "La note maximale doit être strictement positive."})
        if float(note) < 0 or float(note) > float(note_max):
            raise serializers.ValidationError({"note": f"La note doit être comprise entre 0 et {note_max}."})
        return attrs


class PresenceEnregistreeSerializer(TenantSerializerValidationMixin, serializers.ModelSerializer):
    class Meta:
        model = PresenceEnregistree
        fields = "__all__"
        read_only_fields = ["id_etablissement"]


class CreneauEmploiDuTempsSerializer(TenantSerializerValidationMixin, serializers.ModelSerializer):
    class Meta:
        model = CreneauEmploiDuTemps
        fields = "__all__"
        read_only_fields = ["id_etablissement"]


class EntreeCahierTextesSerializer(TenantSerializerValidationMixin, serializers.ModelSerializer):
    class Meta:
        model = EntreeCahierTextes
        fields = "__all__"
        read_only_fields = ["id_etablissement"]


class EvenementCalendrierSerializer(TenantSerializerValidationMixin, serializers.ModelSerializer):
    class Meta:
        model = EvenementCalendrierAcademique
        fields = "__all__"
        read_only_fields = ["id_etablissement"]
