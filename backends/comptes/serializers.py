"""Sérialiseurs utilisateurs, affiliations RBAC, 2FA, sessions et invitations."""
import re

from rest_framework import serializers

from comptes.models import (
    AffiliationEtablissement,
    InvitationUtilisateur,
    SessionActiveUtilisateur,
    TentativeConnexion,
    Utilisateur,
)


class AffiliationSerializer(serializers.ModelSerializer):
    id_etablissement = serializers.CharField(source="etablissement_id")

    class Meta:
        model = AffiliationEtablissement
        fields = ["id_etablissement", "id_role", "fonction_locale"]


class UtilisateurSerializer(serializers.ModelSerializer):
    affiliations = AffiliationSerializer(many=True, read_only=True)
    totp_configure = serializers.SerializerMethodField()
    codes_secours_restants = serializers.SerializerMethodField()
    essai_gratuit_utilise = serializers.SerializerMethodField()
    has_usable_password = serializers.SerializerMethodField()

    class Meta:
        model = Utilisateur
        fields = [
            "id",
            "nom_complet",
            "courriel",
            "auth_provider",
            "google_email",
            "google_picture_url",
            "email_verified",
            "has_usable_password",
            "nom_utilisateur",
            "telephone",
            "initiales_avatar",
            "url_avatar",
            "biographie",
            "poste",
            "departement",
            "ville",
            "pays",
            "url_linkedin",
            "langue_preferee",
            "preferences_notifications",
            "est_super_admin_plateforme",
            "role_plateforme",
            "est_actif",
            "double_facteur_actif",
            "double_facteur_configure_le",
            "totp_configure",
            "codes_secours_restants",
            "essai_gratuit_utilise",
            "doit_changer_mot_de_passe",
            "mot_de_passe_mis_a_jour_le",
            "derniere_activite_le",
            "affiliations",
            "ids_apprenants_lies",
        ]
        read_only_fields = [
            "id",
            "courriel",
            "auth_provider",
            "google_email",
            "google_picture_url",
            "email_verified",
            "has_usable_password",
            "est_super_admin_plateforme",
            "role_plateforme",
            "double_facteur_configure_le",
            "essai_gratuit_utilise",
            "derniere_activite_le",
            "affiliations",
        ]

    def validate_nom_utilisateur(self, valeur: str) -> str:
        propre = (valeur or "").strip().lower()
        if "@" in propre:
            raise serializers.ValidationError(
                "Nom d'utilisateur invalide : le nom d'utilisateur ne peut pas contenir le caractère « @ »."
            )
        if not re.fullmatch(r"[a-z0-9._-]{3,64}", propre):
            raise serializers.ValidationError(
                "Nom d'utilisateur invalide : utilisez entre 3 et 64 caractères (lettres minuscules, chiffres, « . », « _ », « - »)."
            )
        qs = Utilisateur.objects.filter(nom_utilisateur__iexact=propre)
        if self.instance is not None:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError(
                "Ce nom d'utilisateur est déjà utilisé par un autre compte."
            )
        return propre

    def get_totp_configure(self, obj: Utilisateur) -> bool:
        return bool(obj.secret_totp_2fa and obj.double_facteur_actif)

    def get_codes_secours_restants(self, obj: Utilisateur) -> int:
        return len(obj.codes_secours_2fa_hashes or [])

    def get_has_usable_password(self, obj: Utilisateur) -> bool:
        return obj.has_usable_password()

    def get_essai_gratuit_utilise(self, obj: Utilisateur) -> bool:
        if getattr(obj, "essai_gratuit_utilise", False):
            return True
        from django.db.models import Q
        from etablissements.models import Etablissement

        return Etablissement.objects.filter(proprietaire=obj).filter(
            Q(statut_abonnement_saas="ESSAI_14J") | Q(date_fin_essai_saas__isnull=False)
        ).exists()


class UtilisateurPlateformeSerializer(serializers.ModelSerializer):
    affiliations = AffiliationSerializer(many=True, read_only=True)

    class Meta:
        model = Utilisateur
        fields = [
            "id",
            "nom_complet",
            "courriel",
            "nom_utilisateur",
            "telephone",
            "initiales_avatar",
            "url_avatar",
            "poste",
            "langue_preferee",
            "est_super_admin_plateforme",
            "role_plateforme",
            "est_actif",
            "double_facteur_actif",
            "doit_changer_mot_de_passe",
            "verrouille_jusqua",
            "derniere_activite_le",
            "cree_le",
            "affiliations",
        ]
        read_only_fields = fields


class ModificationUtilisateurPlateformeSerializer(serializers.Serializer):
    nom_complet = serializers.CharField(max_length=160, required=False)
    telephone = serializers.CharField(max_length=40, required=False, allow_blank=True)
    poste = serializers.CharField(max_length=120, required=False, allow_blank=True)
    langue_preferee = serializers.ChoiceField(choices=Utilisateur.LANGUES, required=False)
    double_facteur_actif = serializers.BooleanField(required=False)
    role_plateforme = serializers.ChoiceField(choices=Utilisateur.ROLES_PLATEFORME, required=False)


class SessionActiveUtilisateurSerializer(serializers.ModelSerializer):
    utilisateur_courriel = serializers.CharField(source="utilisateur.courriel", read_only=True)
    utilisateur_nom = serializers.CharField(source="utilisateur.nom_complet", read_only=True)

    class Meta:
        model = SessionActiveUtilisateur
        fields = [
            "id",
            "utilisateur",
            "utilisateur_courriel",
            "utilisateur_nom",
            "adresse_ip",
            "agent_utilisateur",
            "methode_connexion",
            "cree_le",
            "derniere_activite_le",
            "revoquee",
            "revoquee_le",
        ]
        read_only_fields = fields


class TentativeConnexionSerializer(serializers.ModelSerializer):
    class Meta:
        model = TentativeConnexion
        fields = [
            "id",
            "identifiant",
            "utilisateur",
            "succes",
            "motif_echec",
            "adresse_ip",
            "agent_utilisateur",
            "horodatage",
        ]
        read_only_fields = fields


class CreationUtilisateurTenantSerializer(serializers.Serializer):
    nom_complet = serializers.CharField(max_length=160)
    courriel = serializers.EmailField()
    telephone = serializers.CharField(max_length=40, required=False, allow_blank=True)
    mot_de_passe = serializers.CharField(min_length=8, write_only=True)
    id_role = serializers.ChoiceField(choices=AffiliationEtablissement.ROLES)
    fonction_locale = serializers.CharField(max_length=120, required=False, allow_blank=True)
    ids_apprenants_lies = serializers.ListField(
        child=serializers.CharField(),
        required=False,
        default=list,
    )


class ModificationUtilisateurTenantSerializer(serializers.Serializer):
    """Sérialiseur scopé pour la mise à jour d'un collaborateur par un administrateur d'établissement."""

    id_role = serializers.ChoiceField(choices=AffiliationEtablissement.ROLES, required=False)
    fonction_locale = serializers.CharField(max_length=120, required=False, allow_blank=True)
    est_actif = serializers.BooleanField(required=False)
    double_facteur_actif = serializers.BooleanField(required=False)
    nom_complet = serializers.CharField(max_length=160, required=False)
    telephone = serializers.CharField(max_length=40, required=False, allow_blank=True)
    ids_apprenants_lies = serializers.ListField(
        child=serializers.CharField(),
        required=False,
    )


class ChangementMotDePasseSerializer(serializers.Serializer):
    ancien_mot_de_passe = serializers.CharField(required=False, allow_blank=True, write_only=True)
    nouveau_mot_de_passe = serializers.CharField(min_length=8, write_only=True)


class InvitationUtilisateurSerializer(serializers.ModelSerializer):
    id_etablissement = serializers.CharField(source="etablissement_id", read_only=True)
    nom_etablissement = serializers.CharField(source="etablissement.nom", read_only=True)
    statut_effectif = serializers.CharField(read_only=True)

    class Meta:
        model = InvitationUtilisateur
        fields = [
            "id",
            "id_etablissement",
            "nom_etablissement",
            "nom_complet",
            "courriel",
            "telephone",
            "id_role",
            "fonction_locale",
            "double_facteur_actif",
            "statut",
            "statut_effectif",
            "origine",
            "cree_le",
            "expire_le",
            "acceptee_le",
            "revoquee_le",
            "dernier_envoi_le",
            "nombre_envois",
            "invite_par_nom",
        ]
        read_only_fields = fields


class LigneInvitationEntreeSerializer(serializers.Serializer):
    nom_complet = serializers.CharField(max_length=160)
    courriel = serializers.EmailField()
    telephone = serializers.CharField(max_length=40, required=False, allow_blank=True, default="")
    id_role = serializers.ChoiceField(choices=AffiliationEtablissement.ROLES)
    fonction_locale = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")


class CreationInvitationIndividuelleSerializer(LigneInvitationEntreeSerializer):
    double_facteur_actif = serializers.BooleanField(required=False, default=False)


class CreationInvitationsGroupeSerializer(serializers.Serializer):
    origine = serializers.ChoiceField(
        choices=[("GROUPE_TEXTE", "GROUPE_TEXTE"), ("GROUPE_EXCEL", "GROUPE_EXCEL")],
        default="GROUPE_TEXTE",
    )
    double_facteur_actif = serializers.BooleanField(required=False, default=False)
    lignes = LigneInvitationEntreeSerializer(many=True)


class ActivationInvitationSerializer(serializers.Serializer):
    mot_de_passe = serializers.CharField(min_length=8, write_only=True, required=False, allow_blank=True)
    mot_de_passe_actuel = serializers.CharField(write_only=True, required=False, allow_blank=True)


class DemandeReinitialisationSerializer(serializers.Serializer):
    identifiant = serializers.CharField(max_length=160, required=False, allow_blank=True)
    courriel = serializers.CharField(max_length=160, required=False, allow_blank=True)


class ConfirmationReinitialisationSerializer(serializers.Serializer):
    identifiant = serializers.CharField(max_length=160, required=False, allow_blank=True)
    courriel = serializers.CharField(max_length=160, required=False, allow_blank=True)
    code_otp = serializers.CharField(max_length=12, required=False, allow_blank=True)
    code = serializers.CharField(max_length=12, required=False, allow_blank=True)
    nouveau_mot_de_passe = serializers.CharField(min_length=8, write_only=True)
