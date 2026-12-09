"""Sérialiseurs scolarité avec validations strictes (téléphone/pays, frais >= 0, bourse, appartenance tenant)."""
from rest_framework import serializers

from api.mixins import TenantSerializerValidationMixin
from api.validators import valider_courriel, valider_telephone_pays
from etablissements.models import Etablissement
from pedagogie.models import ElementPedagogique
from scolarite.models import (
    Apprenant,
    AttributionBadge,
    InscriptionApprenant,
    PartenaireStage,
    PersonnelEnseignant,
    SoutenanceMemoire,
    UniteAcademique,
)


class UniteAcademiqueSerializer(TenantSerializerValidationMixin, serializers.ModelSerializer):
    class Meta:
        model = UniteAcademique
        fields = [
            "id",
            "id_etablissement",
            "code",
            "nom",
            "categorie",
            "niveau_ou_duree",
            "indication_horaire",
            "capacite",
            "frais_scolarite_htg",
            "frais_inscription_htg",
            "repartition_facturation",
            "responsable_nom",
        ]
        read_only_fields = ["id_etablissement"]

    def validate(self, attrs):
        attrs = super().validate(attrs)
        for champ in ("frais_scolarite_htg", "frais_inscription_htg"):
            if champ in attrs and float(attrs[champ]) < 0:
                raise serializers.ValidationError({champ: "Les frais doivent être positifs ou nuls."})
        if "capacite" in attrs and int(attrs["capacite"]) < 1:
            raise serializers.ValidationError({"capacite": "La capacité doit être d'au moins 1 place."})
        return attrs


class ApprenantSerializer(TenantSerializerValidationMixin, serializers.ModelSerializer):
    class Meta:
        model = Apprenant
        fields = "__all__"
        read_only_fields = [
            "id_etablissement",
            "total_paye_htg",
            "statut_paiement",
            "moyenne_generale",
            "taux_assiduite",
        ]

    def validate(self, attrs):
        attrs = super().validate(attrs)
        etab_id = self.context.get("etablissement_id") or getattr(self.instance, "id_etablissement_id", None)
        etab = Etablissement.objects.filter(id=etab_id).first()
        if etab and "telephone" in attrs:
            try:
                attrs["telephone"] = valider_telephone_pays(attrs["telephone"], etab.code_pays)
            except ValueError as exc:
                raise serializers.ValidationError({"telephone": str(exc)}) from exc
        if attrs.get("courriel"):
            try:
                attrs["courriel"] = valider_courriel(attrs["courriel"])
            except ValueError as exc:
                raise serializers.ValidationError({"courriel": str(exc)}) from exc
        if "pourcentage_bourse" in attrs:
            bourse = float(attrs["pourcentage_bourse"])
            if bourse < 0 or bourse > 100:
                raise serializers.ValidationError(
                    {"pourcentage_bourse": "La bourse doit être comprise entre 0 et 100 %."}
                )
        if "total_du_htg" in attrs and float(attrs["total_du_htg"]) < 0:
            raise serializers.ValidationError({"total_du_htg": "Le montant dû doit être >= 0."})
        return attrs


class InscriptionApprenantSerializer(TenantSerializerValidationMixin, serializers.ModelSerializer):
    class Meta:
        model = InscriptionApprenant
        fields = "__all__"
        read_only_fields = [
            "id_etablissement",
            "montant_brut_htg",
            "montant_net_htg",
            "cree_le",
            "modifie_le",
        ]

    def validate(self, attrs):
        attrs = super().validate(attrs)
        if "pourcentage_bourse" in attrs:
            bourse = float(attrs["pourcentage_bourse"])
            if bourse < 0 or bourse > 100:
                raise serializers.ValidationError(
                    {"pourcentage_bourse": "La bourse doit être comprise entre 0 et 100 %."}
                )
        return attrs


class PersonnelEnseignantSerializer(TenantSerializerValidationMixin, serializers.ModelSerializer):
    ids_unites_assignees = serializers.PrimaryKeyRelatedField(
        source="unites_assignees",
        many=True,
        queryset=UniteAcademique.objects.all(),
        required=False,
    )
    ids_elements_assignes = serializers.PrimaryKeyRelatedField(
        source="elements_assignes",
        many=True,
        queryset=ElementPedagogique.objects.all(),
        required=False,
    )

    class Meta:
        model = PersonnelEnseignant
        fields = [
            "id",
            "id_etablissement",
            "code",
            "nom_complet",
            "specialite",
            "type_contrat",
            "telephone",
            "courriel",
            "ids_unites_assignees",
            "ids_elements_assignes",
            "heures_mensuelles",
            "taux_horaire_ou_mensuel_htg",
        ]
        read_only_fields = ["id_etablissement"]


class PartenaireStageSerializer(TenantSerializerValidationMixin, serializers.ModelSerializer):
    class Meta:
        model = PartenaireStage
        fields = "__all__"
        read_only_fields = ["id_etablissement"]


class SoutenanceMemoireSerializer(TenantSerializerValidationMixin, serializers.ModelSerializer):
    class Meta:
        model = SoutenanceMemoire
        fields = "__all__"
        read_only_fields = ["id_etablissement"]


class AttributionBadgeSerializer(TenantSerializerValidationMixin, serializers.ModelSerializer):
    class Meta:
        model = AttributionBadge
        fields = "__all__"
        read_only_fields = ["id_etablissement"]
