"""Sérialiseurs services annexes."""
from rest_framework import serializers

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


class LivreBibliothequeSerializer(serializers.ModelSerializer):
    class Meta:
        model = LivreBibliotheque
        fields = "__all__"
        read_only_fields = ["id_etablissement"]


class EmpruntBibliothequeSerializer(serializers.ModelSerializer):
    class Meta:
        model = EmpruntBibliotheque
        fields = "__all__"
        read_only_fields = ["id_etablissement"]


class VisiteInfirmerieSerializer(serializers.ModelSerializer):
    class Meta:
        model = VisiteInfirmerie
        fields = "__all__"
        read_only_fields = ["id_etablissement"]


class IncidentDisciplineSerializer(serializers.ModelSerializer):
    class Meta:
        model = IncidentDiscipline
        fields = "__all__"
        read_only_fields = ["id_etablissement"]


class AbonnementServiceSerializer(serializers.ModelSerializer):
    class Meta:
        model = AbonnementService
        fields = "__all__"
        read_only_fields = ["id_etablissement"]


class ArticleInventaireSerializer(serializers.ModelSerializer):
    class Meta:
        model = ArticleInventaire
        fields = "__all__"
        read_only_fields = ["id_etablissement"]


class PretMaterielSerializer(serializers.ModelSerializer):
    class Meta:
        model = PretMateriel
        fields = "__all__"
        read_only_fields = ["id_etablissement"]


class FicheAncienEtudiantSerializer(serializers.ModelSerializer):
    class Meta:
        model = FicheAncienEtudiant
        fields = "__all__"
        read_only_fields = ["id_etablissement"]


class DemandeCongeSerializer(serializers.ModelSerializer):
    class Meta:
        model = DemandeConge
        fields = "__all__"
        read_only_fields = ["id_etablissement"]
