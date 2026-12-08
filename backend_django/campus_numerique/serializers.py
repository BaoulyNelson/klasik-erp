"""Sérialiseurs Campus Numérique / LMS."""
from rest_framework import serializers

from campus_numerique.models import DevoirLms, RemiseDevoirLms, RessourcePedagogiqueLms


class RessourceLmsSerializer(serializers.ModelSerializer):
    class Meta:
        model = RessourcePedagogiqueLms
        fields = "__all__"
        read_only_fields = ["id_etablissement"]


class DevoirLmsSerializer(serializers.ModelSerializer):
    class Meta:
        model = DevoirLms
        fields = "__all__"
        read_only_fields = ["id_etablissement"]


class RemiseDevoirLmsSerializer(serializers.ModelSerializer):
    class Meta:
        model = RemiseDevoirLms
        fields = "__all__"
        read_only_fields = ["id_etablissement"]
