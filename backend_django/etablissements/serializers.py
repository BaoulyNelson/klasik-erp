"""Sérialiseurs pour ConfigurationPlateforme et Etablissement (multi-pays ISO)."""
from rest_framework import serializers

from api.validators import (
    valider_code_devise_iso,
    valider_code_pays_iso,
    valider_courriel,
    valider_fuseau_iana,
    valider_telephone_pays,
)
from comptes.models import AffiliationEtablissement
from etablissements.models import CompteBancaire, ConfigurationPlateforme, Etablissement


class ConfigurationPlateformeSerializer(serializers.ModelSerializer):
    class Meta:
        model = ConfigurationPlateforme
        fields = [
            "nom_plateforme",
            "accroche_courte",
            "slogan",
            "titre_banniere",
            "resume_pied_page",
            "horaires_support",
            "url_logo",
            "initiales_logo",
            "couleur_marque",
            "courriel_support",
            "telephone_support",
            "site_web",
            "adresse_siege",
            "entite_legale",
            "autoriser_creation_autonome",
        ]


class CompteBancaireSerializer(serializers.ModelSerializer):
    class Meta:
        model = CompteBancaire
        fields = ["id", "nom_banque", "numero_compte", "devise", "titulaire", "par_defaut", "actif"]

    def validate_devise(self, valeur: str) -> str:
        try:
            return valider_code_devise_iso(valeur)
        except ValueError as exc:
            raise serializers.ValidationError(str(exc)) from exc


class EtablissementSerializer(serializers.ModelSerializer):
    comptes_bancaires = CompteBancaireSerializer(many=True, read_only=True)

    class Meta:
        model = Etablissement
        fields = [
            "id",
            "code",
            "nom",
            "nom_court",
            "type",
            "code_pays",
            "nom_pays",
            "fuseau_horaire",
            "autorite_tutelle",
            "ville",
            "adresse",
            "telephone",
            "courriel",
            "site_web",
            "annee_academique",
            "libelle_periode_courante",
            "devise_defaut",
            "taux_change_usd",
            "format_matricule",
            "echelle_notation",
            "note_passage",
            "couleur_accent",
            "devise_etablissement",
            "url_logo",
            "titre_direction",
            "nom_direction",
            "code_sceau",
            "services_actifs",
            "offre_saas",
            "statut_abonnement_saas",
            "date_fin_essai_saas",
            "reference_paiement_saas",
            "bloquer_documents_si_impaye",
            "statut",
            "comptes_bancaires",
        ]

    def validate(self, attrs):
        code_pays = attrs.get("code_pays", getattr(self.instance, "code_pays", "HT"))
        try:
            code_pays_norm = valider_code_pays_iso(code_pays)
        except ValueError as exc:
            raise serializers.ValidationError({"code_pays": str(exc)}) from exc
        attrs["code_pays"] = code_pays_norm

        if "devise_defaut" in attrs:
            try:
                attrs["devise_defaut"] = valider_code_devise_iso(attrs["devise_defaut"])
            except ValueError as exc:
                raise serializers.ValidationError({"devise_defaut": str(exc)}) from exc

        if "fuseau_horaire" in attrs:
            try:
                attrs["fuseau_horaire"] = valider_fuseau_iana(attrs["fuseau_horaire"])
            except ValueError as exc:
                raise serializers.ValidationError({"fuseau_horaire": str(exc)}) from exc

        if "courriel" in attrs:
            try:
                attrs["courriel"] = valider_courriel(attrs["courriel"])
            except ValueError as exc:
                raise serializers.ValidationError({"courriel": str(exc)}) from exc

        if "telephone" in attrs:
            try:
                attrs["telephone"] = valider_telephone_pays(attrs["telephone"], code_pays_norm)
            except ValueError as exc:
                raise serializers.ValidationError({"telephone": str(exc)}) from exc

        if attrs.get("taux_change_usd") is not None and float(attrs["taux_change_usd"]) <= 0:
            raise serializers.ValidationError({"taux_change_usd": "Le taux de change doit être > 0."})

        return attrs


class EtablissementParametresTenantSerializer(EtablissementSerializer):
    """Sérialiseur restreint aux administrateurs d'établissement (empêche l'auto-validation SaaS ou réactivation)."""

    class Meta(EtablissementSerializer.Meta):
        read_only_fields = [
            "id",
            "statut",
            "statut_abonnement_saas",
            "date_fin_essai_saas",
        ]


class EtablissementPlateformeSerializer(EtablissementSerializer):
    """Serializer enrichi réservé exclusivement au Super-admin Plateforme."""

    proprietaire_nom = serializers.SerializerMethodField()
    proprietaire_courriel = serializers.SerializerMethodField()
    proprietaire_telephone = serializers.SerializerMethodField()
    administrateurs_affilies = serializers.SerializerMethodField()
    nombre_apprenants_total = serializers.SerializerMethodField()

    class Meta(EtablissementSerializer.Meta):
        fields = [
            *EtablissementSerializer.Meta.fields,
            "cree_le",
            "proprietaire_nom",
            "proprietaire_courriel",
            "proprietaire_telephone",
            "administrateurs_affilies",
            "nombre_apprenants_total",
        ]

    def _resoudre_directeur_principal(self, obj: Etablissement):
        if obj.proprietaire:
            return obj.proprietaire
        aff = (
            AffiliationEtablissement.objects.filter(
                etablissement=obj, id_role__in=["DIRECTEUR", "ADMIN_ETAB"]
            )
            .select_related("utilisateur")
            .order_by("id")
            .first()
        )
        return aff.utilisateur if aff else None

    def get_proprietaire_nom(self, obj: Etablissement) -> str:
        titulaire = self._resoudre_directeur_principal(obj)
        return titulaire.nom_complet if titulaire else obj.nom_direction

    def get_proprietaire_courriel(self, obj: Etablissement) -> str:
        titulaire = self._resoudre_directeur_principal(obj)
        return titulaire.courriel if titulaire else obj.courriel

    def get_proprietaire_telephone(self, obj: Etablissement) -> str:
        titulaire = self._resoudre_directeur_principal(obj)
        return titulaire.telephone if titulaire and titulaire.telephone else obj.telephone

    def get_administrateurs_affilies(self, obj: Etablissement) -> list[dict]:
        affs = AffiliationEtablissement.objects.filter(
            etablissement=obj, id_role__in=["DIRECTEUR", "ADMIN_ETAB"]
        ).select_related("utilisateur")
        return [
            {
                "nom_complet": aff.utilisateur.nom_complet,
                "courriel": aff.utilisateur.courriel,
                "id_role": aff.id_role,
                "fonction_locale": aff.fonction_locale,
            }
            for aff in affs
        ]

    def get_nombre_apprenants_total(self, obj: Etablissement) -> int:
        return obj.apprenants.count()
