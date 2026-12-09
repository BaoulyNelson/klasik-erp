"""Sérialiseurs services annexes avec validation cross-tenant automatique."""
from rest_framework import serializers

from api.mixins import TenantSerializerValidationMixin
from services_annexes.models import (
    AbonnementService,
    ArticleInventaire,
    DemandeConge,
    EmpruntBibliotheque,
    FicheAncienEtudiant,
    IncidentDiscipline,
    LivreBibliotheque,
    PretMateriel,
    VisiteInfirmerie,
)


class LivreBibliothequeSerializer(TenantSerializerValidationMixin, serializers.ModelSerializer):
    class Meta:
        model = LivreBibliotheque
        fields = "__all__"
        read_only_fields = ["id_etablissement"]


class EmpruntBibliothequeSerializer(TenantSerializerValidationMixin, serializers.ModelSerializer):
    class Meta:
        model = EmpruntBibliotheque
        fields = "__all__"
        read_only_fields = ["id_etablissement"]


class VisiteInfirmerieSerializer(TenantSerializerValidationMixin, serializers.ModelSerializer):
    class Meta:
        model = VisiteInfirmerie
        fields = "__all__"
        read_only_fields = ["id_etablissement"]


class IncidentDisciplineSerializer(TenantSerializerValidationMixin, serializers.ModelSerializer):
    class Meta:
        model = IncidentDiscipline
        fields = "__all__"
        read_only_fields = ["id_etablissement"]


class AbonnementServiceSerializer(TenantSerializerValidationMixin, serializers.ModelSerializer):
    class Meta:
        model = AbonnementService
        fields = "__all__"
        read_only_fields = ["id_etablissement"]


class ArticleInventaireSerializer(TenantSerializerValidationMixin, serializers.ModelSerializer):
    class Meta:
        model = ArticleInventaire
        fields = "__all__"
        read_only_fields = ["id_etablissement"]


class PretMaterielSerializer(TenantSerializerValidationMixin, serializers.ModelSerializer):
    class Meta:
        model = PretMateriel
        fields = "__all__"
        read_only_fields = ["id_etablissement"]


class FicheAncienEtudiantSerializer(TenantSerializerValidationMixin, serializers.ModelSerializer):
    class Meta:
        model = FicheAncienEtudiant
        fields = "__all__"
        read_only_fields = ["id_etablissement"]


class DemandeCongeSerializer(TenantSerializerValidationMixin, serializers.ModelSerializer):
    class Meta:
        model = DemandeConge
        fields = "__all__"
        read_only_fields = ["id_etablissement"]
