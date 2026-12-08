"""Sérialiseurs scolarité avec validations strictes (téléphone/pays, frais >= 0, appartenance tenant)."""
from rest_framework import serializers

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


class UniteAcademiqueSerializer(serializers.ModelSerializer):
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
        for champ in ("frais_scolarite_htg", "frais_inscription_htg"):
            if champ in attrs and float(attrs[champ]) < 0:
                raise serializers.ValidationError({champ: "Les frais doivent être positifs ou nuls."})
        if "capacite" in attrs and int(attrs["capacite"]) < 1:
            raise serializers.ValidationError({"capacite": "La capacité doit être d'au moins 1 place."})
        return attrs


class ApprenantSerializer(serializers.ModelSerializer):
    class Meta:
        model = Apprenant
        fields = "__all__"
        read_only_fields = ["id_etablissement"]

    def validate(self, attrs):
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
        unite = attrs.get("id_unite")
        if unite and str(unite.id_etablissement_id) != str(etab_id):
            raise serializers.ValidationError({"id_unite": "Unité n'appartenant pas à cet établissement."})
        return attrs


class InscriptionApprenantSerializer(serializers.ModelSerializer):
    class Meta:
        model = InscriptionApprenant
        fields = "__all__"
        read_only_fields = ["id_etablissement", "cree_le", "modifie_le"]

    def validate(self, attrs):
        etab_id = self.context.get("etablissement_id") or getattr(self.instance, "id_etablissement_id", None)
        apprenant = attrs.get("id_apprenant")
        if apprenant and str(apprenant.id_etablissement_id) != str(etab_id):
            raise serializers.ValidationError({"id_apprenant": "Apprenant hors de cet établissement."})
        unite = attrs.get("id_unite")
        if unite and str(unite.id_etablissement_id) != str(etab_id):
            raise serializers.ValidationError({"id_unite": "Unité hors de cet établissement."})
        return attrs


class PersonnelEnseignantSerializer(serializers.ModelSerializer):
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

    def validate(self, attrs):
        etab_id = self.context.get("etablissement_id") or getattr(self.instance, "id_etablissement_id", None)
        unites = attrs.get("unites_assignees", [])
        if any(str(u.id_etablissement_id) != str(etab_id) for u in unites):
            raise serializers.ValidationError({"ids_unites_assignees": "Toutes les unités doivent appartenir à l'établissement."})
        elements = attrs.get("elements_assignes", [])
        if any(str(el.id_etablissement_id) != str(etab_id) for el in elements):
            raise serializers.ValidationError({"ids_elements_assignes": "Toutes les matières doivent appartenir à l'établissement."})
        return attrs


class PartenaireStageSerializer(serializers.ModelSerializer):
    class Meta:
        model = PartenaireStage
        fields = "__all__"
        read_only_fields = ["id_etablissement"]


class SoutenanceMemoireSerializer(serializers.ModelSerializer):
    class Meta:
        model = SoutenanceMemoire
        fields = "__all__"
        read_only_fields = ["id_etablissement"]


class AttributionBadgeSerializer(serializers.ModelSerializer):
    class Meta:
        model = AttributionBadge
        fields = "__all__"
        read_only_fields = ["id_etablissement"]
