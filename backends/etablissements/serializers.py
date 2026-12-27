"""Sérialiseurs ConfigurationPlateforme, Etablissement et Gouvernance SaaS (multi-pays ISO)."""
import math

from rest_framework import serializers

from api.permissions import ROLES_PERMISSIONS
from api.validators import (
    valider_code_devise_iso,
    valider_code_pays_iso,
    valider_courriel,
    valider_fuseau_iana,
    valider_telephone_pays,
)
from comptes.models import AffiliationEtablissement
from etablissements.models import (
    AnnonceGlobalePlateforme,
    AutoriteTutelleConfig,
    CodePromoSaas,
    CompteBancaire,
    ConfigurationPlateforme,
    DonPlateforme,
    Etablissement,
    EvenementFunnelCreation,
    FactureSaas,
    JournalAuditPlateforme,
    ModeleConfigurationType,
    OrganisationReseau,
    PaiementSaas,
    SauvegardeTenantLog,
    SessionSupportExceptionnel,
    TicketSupportPlateforme,
    TypeEtablissementConfig,
)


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
            "tarifs_forfaits_usd",
            "parametres_systeme",
            "modeles_messages",
            "drapeaux_fonctionnalites",
        ]

    def validate_tarifs_forfaits_usd(self, valeur):
        offres = {"Gratuit", "Essentiel", "Croissance", "Institutionnel"}
        if not isinstance(valeur, dict) or set(valeur) != offres:
            raise serializers.ValidationError("Les quatre forfaits doivent être configurés.")

        tarifs_valides = {}
        for offre, tarif in valeur.items():
            if not isinstance(tarif, dict):
                raise serializers.ValidationError(f"Configuration invalide pour {offre}.")
            prix = tarif.get("prix_mensuel_usd")
            quota = tarif.get("quota_apprenants")
            prix_fini = type(prix) is int or (type(prix) is float and math.isfinite(prix))
            if (
                type(prix) not in (int, float)
                or not prix_fini
                or prix < 0
                or (offre == "Gratuit" and prix != 0)
            ):
                raise serializers.ValidationError(f"Prix invalide pour {offre}.")
            if quota is not None and (type(quota) is not int or quota < 1):
                raise serializers.ValidationError(f"Quota invalide pour {offre}.")
            tarifs_valides[offre] = {
                "prix_mensuel_usd": prix,
                "quota_apprenants": quota,
            }
        return tarifs_valides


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
    organisation_nom = serializers.CharField(source="id_organisation.nom", read_only=True, default="")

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
            "surcharges_permissions",
            "offre_saas",
            "statut_abonnement_saas",
            "date_fin_essai_saas",
            "date_expiration_abonnement",
            "reference_paiement_saas",
            "moyen_paiement_saas",
            "devise_paiement_saas",
            "taux_change_paiement_saas",
            "montant_paiement_saas",
            "coordonnees_paiement_saas",
            "date_paiement_saas",
            "bloquer_documents_si_impaye",
            "statut",
            "motif_statut",
            "est_supprime",
            "supprime_le",
            "purge_prevue_le",
            "derniere_activite_le",
            "quota_apprenants_personnalise",
            "modele_configuration_version",
            "anomalies_detectees",
            "id_organisation",
            "organisation_nom",
            "comptes_bancaires",
        ]

    def validate(self, attrs):
        offre_saas = attrs.get("offre_saas", getattr(self.instance, "offre_saas", "Gratuit"))
        statut_abonnement = attrs.get(
            "statut_abonnement_saas",
            getattr(self.instance, "statut_abonnement_saas", "GRATUIT"),
        )
        if self.instance is None and offre_saas != "Gratuit" and statut_abonnement == "ESSAI_14J":
            raise serializers.ValidationError(
                {"statut_abonnement_saas": "L'essai gratuit est réservé au forfait Gratuit."}
            )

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

    def validate_surcharges_permissions(self, valeur):
        if valeur is None:
            return {}
        if not isinstance(valeur, dict):
            raise serializers.ValidationError("Les surcharges de permissions doivent être un dictionnaire.")

        roles_autorises = {r for r in ROLES_PERMISSIONS.keys() if r != "SUPER_ADMIN"}
        permissions_valides = {
            p
            for role_id, perms in ROLES_PERMISSIONS.items()
            if role_id != "SUPER_ADMIN"
            for p in perms
        } - {"plateforme:gerer"}

        resultat: dict[str, list[str]] = {}
        for role_id, perms in valeur.items():
            if not isinstance(role_id, str) or role_id not in roles_autorises:
                raise serializers.ValidationError(f"Rôle RBAC non autorisé pour surcharge : {role_id}.")
            if not isinstance(perms, list):
                raise serializers.ValidationError(f"La liste de permissions pour {role_id} est invalide.")
            liste_propre: list[str] = []
            vus: set[str] = set()
            for perm in perms:
                if not isinstance(perm, str) or perm not in permissions_valides:
                    raise serializers.ValidationError(
                        f"Permission RBAC non autorisée : {perm}."
                    )
                if perm not in vus:
                    vus.add(perm)
                    liste_propre.append(perm)
            resultat[role_id] = liste_propre
        return resultat


class EtablissementParametresTenantSerializer(EtablissementSerializer):
    """Sérialiseur restreint aux administrateurs d'établissement (empêche l'auto-validation SaaS ou réactivation)."""

    class Meta(EtablissementSerializer.Meta):
        read_only_fields = [
            "id",
            "statut",
            "motif_statut",
            "est_supprime",
            "supprime_le",
            "purge_prevue_le",
            "statut_abonnement_saas",
            "date_fin_essai_saas",
            "date_expiration_abonnement",
            "devise_paiement_saas",
            "taux_change_paiement_saas",
            "montant_paiement_saas",
            "coordonnees_paiement_saas",
            "date_paiement_saas",
            "quota_apprenants_personnalise",
        ]


class EtablissementPlateformeSerializer(EtablissementSerializer):
    """Serializer agrégé réservé au Super-admin Plateforme (zéro donnée personnelle apprenant)."""

    id_proprietaire = serializers.CharField(source="proprietaire_id", read_only=True, allow_null=True)
    proprietaire_nom = serializers.SerializerMethodField()
    proprietaire_courriel = serializers.SerializerMethodField()
    proprietaire_telephone = serializers.SerializerMethodField()
    proprietaire_derniere_connexion = serializers.SerializerMethodField()
    administrateurs_affilies = serializers.SerializerMethodField()
    nombre_apprenants_total = serializers.SerializerMethodField()
    nombre_unites_total = serializers.SerializerMethodField()
    nombre_enseignants_total = serializers.SerializerMethodField()
    nombre_documents_total = serializers.SerializerMethodField()
    modules_actifs_compte = serializers.SerializerMethodField()
    onboarding_progression = serializers.SerializerMethodField()

    class Meta(EtablissementSerializer.Meta):
        fields = [
            *EtablissementSerializer.Meta.fields,
            "cree_le",
            "id_proprietaire",
            "proprietaire_nom",
            "proprietaire_courriel",
            "proprietaire_telephone",
            "proprietaire_derniere_connexion",
            "administrateurs_affilies",
            "nombre_apprenants_total",
            "nombre_unites_total",
            "nombre_enseignants_total",
            "nombre_documents_total",
            "modules_actifs_compte",
            "onboarding_progression",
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

    def get_proprietaire_derniere_connexion(self, obj: Etablissement):
        titulaire = self._resoudre_directeur_principal(obj)
        if titulaire and titulaire.derniere_activite_le:
            return titulaire.derniere_activite_le.isoformat()
        return None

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

    def get_nombre_unites_total(self, obj: Etablissement) -> int:
        return obj.unites.count()

    def get_nombre_enseignants_total(self, obj: Etablissement) -> int:
        return obj.enseignants.count()

    def get_nombre_documents_total(self, obj: Etablissement) -> int:
        return obj.documents_emis.count()

    def get_modules_actifs_compte(self, obj: Etablissement) -> int:
        if not isinstance(obj.services_actifs, dict):
            return 0
        return sum(1 for v in obj.services_actifs.values() if v)

    def get_onboarding_progression(self, obj: Etablissement) -> int:
        etapes = [
            obj.unites.exists(),
            obj.elements_pedagogiques.exists(),
            obj.apprenants.exists(),
            bool(obj.url_logo or obj.code_sceau),
            obj.comptes_bancaires.filter(actif=True).exists(),
        ]
        return int(round((sum(1 for e in etapes if e) / len(etapes)) * 100))


class OrganisationReseauSerializer(serializers.ModelSerializer):
    nombre_etablissements = serializers.SerializerMethodField()

    class Meta:
        model = OrganisationReseau
        fields = [
            "id",
            "nom",
            "code",
            "code_pays",
            "courriel_contact",
            "telephone_contact",
            "est_actif",
            "cree_le",
            "nombre_etablissements",
        ]

    def get_nombre_etablissements(self, obj: OrganisationReseau) -> int:
        return obj.etablissements.filter(est_supprime=False).count()


class TypeEtablissementConfigSerializer(serializers.ModelSerializer):
    class Meta:
        model = TypeEtablissementConfig
        fields = "__all__"


class AutoriteTutelleConfigSerializer(serializers.ModelSerializer):
    class Meta:
        model = AutoriteTutelleConfig
        fields = "__all__"


class ModeleConfigurationTypeSerializer(serializers.ModelSerializer):
    class Meta:
        model = ModeleConfigurationType
        fields = "__all__"


class CodePromoSaasSerializer(serializers.ModelSerializer):
    class Meta:
        model = CodePromoSaas
        fields = "__all__"
        read_only_fields = ["id", "cree_le", "utilisations_actuelles"]


class DonPlateformeSerializer(serializers.ModelSerializer):
    donateur_nom_compte = serializers.CharField(
        source="donateur.nom_complet",
        read_only=True,
        allow_null=True,
    )
    donateur_courriel_compte = serializers.CharField(
        source="donateur.courriel",
        read_only=True,
        allow_null=True,
    )
    reference_transaction = serializers.CharField(max_length=120, min_length=4)
    simuler_confirmation = serializers.BooleanField(write_only=True, required=False, default=False)

    class Meta:
        model = DonPlateforme
        fields = [
            "id",
            "donateur_nom_compte",
            "donateur_courriel_compte",
            "nom_donateur",
            "courriel_donateur",
            "libelle_objet",
            "moyen_paiement",
            "reference_transaction",
            "montant_usd",
            "montant_converti",
            "devise",
            "taux_change_usd",
            "statut",
            "mode_test",
            "simuler_confirmation",
            "cree_le",
        ]
        read_only_fields = [
            "id",
            "donateur_nom_compte",
            "donateur_courriel_compte",
            "statut",
            "mode_test",
            "cree_le",
        ]

    def validate_montant_usd(self, valeur):
        if valeur <= 0 or valeur > 1_000_000:
            raise serializers.ValidationError("Le montant du don doit être entre 0,01 et 1 000 000 USD.")
        return valeur

    def validate_montant_converti(self, valeur):
        if valeur <= 0:
            raise serializers.ValidationError("Le montant converti doit être supérieur à zéro.")
        return valeur

    def validate_taux_change_usd(self, valeur):
        if valeur <= 0:
            raise serializers.ValidationError("Le taux de change doit être supérieur à zéro.")
        return valeur

    def create(self, validated_data):
        validated_data["mode_test"] = validated_data.pop("simuler_confirmation", False)
        return super().create(validated_data)


class PaiementSaasSerializer(serializers.ModelSerializer):
    etablissement_nom = serializers.CharField(source="id_etablissement.nom", read_only=True)
    etablissement_code = serializers.CharField(source="id_etablissement.code", read_only=True)
    valide_par_courriel = serializers.CharField(source="valide_par.courriel", read_only=True, default="")

    class Meta:
        model = PaiementSaas
        fields = [
            "id",
            "id_etablissement",
            "etablissement_nom",
            "etablissement_code",
            "offre_saas",
            "moyen_paiement_saas",
            "reference_paiement",
            "devise",
            "taux_change_usd",
            "montant_usd_brut",
            "reduction_usd",
            "montant_usd_net",
            "montant_devise_paiement",
            "code_promo",
            "statut",
            "motif_decision",
            "reference_doublon_detectee",
            "valide_par_courriel",
            "cree_le",
            "traite_le",
        ]


class FactureSaasSerializer(serializers.ModelSerializer):
    etablissement_nom = serializers.CharField(source="id_etablissement.nom", read_only=True)

    class Meta:
        model = FactureSaas
        fields = [
            "id",
            "numero_facture",
            "id_etablissement",
            "etablissement_nom",
            "id_paiement",
            "offre_saas",
            "periode_debut",
            "periode_fin",
            "montant_usd",
            "devise",
            "montant_devise",
            "statut",
            "cree_le",
        ]


class JournalAuditPlateformeSerializer(serializers.ModelSerializer):
    class Meta:
        model = JournalAuditPlateforme
        fields = "__all__"


class SessionSupportExceptionnelSerializer(serializers.ModelSerializer):
    etablissement_nom = serializers.CharField(source="id_etablissement.nom", read_only=True)
    admin_support_courriel = serializers.CharField(source="admin_support.courriel", read_only=True)
    approuve_par_courriel = serializers.CharField(source="approuve_par.courriel", read_only=True, default="")

    class Meta:
        model = SessionSupportExceptionnel
        fields = [
            "id",
            "id_etablissement",
            "etablissement_nom",
            "admin_support",
            "admin_support_courriel",
            "approuve_par",
            "approuve_par_courriel",
            "motif",
            "statut",
            "duree_minutes",
            "cree_le",
            "approuvee_le",
            "expire_le",
            "revoquee_le",
        ]


class TicketSupportPlateformeSerializer(serializers.ModelSerializer):
    etablissement_nom = serializers.CharField(source="id_etablissement.nom", read_only=True, default="")
    cree_par_courriel = serializers.CharField(source="cree_par.courriel", read_only=True, default="")
    assigne_a_courriel = serializers.CharField(source="assigne_a.courriel", read_only=True, default="")

    class Meta:
        model = TicketSupportPlateforme
        fields = [
            "id",
            "id_etablissement",
            "etablissement_nom",
            "cree_par",
            "cree_par_courriel",
            "sujet",
            "categorie",
            "priorite",
            "statut",
            "message_initial",
            "reponse_plateforme",
            "assigne_a",
            "assigne_a_courriel",
            "cree_le",
            "mis_a_jour_le",
        ]


class AnnonceGlobalePlateformeSerializer(serializers.ModelSerializer):
    message = serializers.CharField(source="contenu")
    niveau = serializers.CharField(required=False, default="INFO")

    class Meta:
        model = AnnonceGlobalePlateforme
        fields = [
            "id",
            "titre",
            "message",
            "niveau",
            "cible_pays",
            "cible_offre",
            "est_active",
            "date_debut",
            "date_fin",
            "cree_le",
        ]
        read_only_fields = ["id", "date_debut", "cree_le"]

    def validate_niveau(self, valeur):
        if valeur == "AVERTISSEMENT":
            return "ALERTE"
        if valeur not in {"INFO", "ALERTE", "MAINTENANCE"}:
            raise serializers.ValidationError("Niveau d'annonce invalide.")
        return valeur

    def to_representation(self, instance):
        representation = super().to_representation(instance)
        if representation["niveau"] == "ALERTE":
            representation["niveau"] = "AVERTISSEMENT"
        return representation


class EvenementFunnelCreationSerializer(serializers.ModelSerializer):
    class Meta:
        model = EvenementFunnelCreation
        fields = "__all__"


class SauvegardeTenantLogSerializer(serializers.ModelSerializer):
    etablissement_nom = serializers.CharField(source="id_etablissement.nom", read_only=True, default="")
    declenche_par_courriel = serializers.CharField(source="declenche_par.courriel", read_only=True, default="")

    class Meta:
        model = SauvegardeTenantLog
        fields = [
            "id",
            "id_etablissement",
            "etablissement_nom",
            "type_operation",
            "statut",
            "taille_octets",
            "declenche_par",
            "declenche_par_courriel",
            "note",
            "cree_le",
        ]
