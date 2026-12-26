"""Sérialiseurs Campus Numérique / LMS avec validation cross-tenant automatique."""
from rest_framework import serializers

from api.mixins import TenantSerializerValidationMixin
from campus_numerique.models import DevoirLms, RemiseDevoirLms, RessourcePedagogiqueLms


class RessourceLmsSerializer(TenantSerializerValidationMixin, serializers.ModelSerializer):
    class Meta:
        model = RessourcePedagogiqueLms
        fields = "__all__"
        read_only_fields = ["id_etablissement"]


class DevoirLmsSerializer(TenantSerializerValidationMixin, serializers.ModelSerializer):
    class Meta:
        model = DevoirLms
        fields = "__all__"
        read_only_fields = ["id_etablissement"]

    def validate_points_max(self, valeur: float) -> float:
        if float(valeur) <= 0:
            raise serializers.ValidationError("Les points maximum doivent être strictement positifs.")
        return valeur


class RemiseDevoirLmsSerializer(TenantSerializerValidationMixin, serializers.ModelSerializer):
    class Meta:
        model = RemiseDevoirLms
        fields = "__all__"
        read_only_fields = ["id_etablissement"]

    def validate(self, attrs):
        attrs = super().validate(attrs)
        devoir = attrs.get("id_devoir") or getattr(self.instance, "id_devoir", None)
        note = attrs.get("note_attribuee")
        if note is not None and devoir is not None:
            if float(note) < 0 or float(note) > float(devoir.points_max):
                raise serializers.ValidationError(
                    {"note_attribuee": f"La note doit être comprise entre 0 et {devoir.points_max}."}
                )
        pieces = attrs.get("pieces_remises")
        if pieces is not None and (
            not isinstance(pieces, list) or any(not isinstance(item, dict) for item in pieces)
        ):
            raise serializers.ValidationError(
                {"pieces_remises": "Format de liste de pièces remises invalide."}
            )
        return attrs
