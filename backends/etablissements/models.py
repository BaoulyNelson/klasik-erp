"""Modèles ConfigurationPlateforme, Etablissement, Gouvernance SaaS, Facturation et Support."""
import uuid

from django.conf import settings
from django.db import models


def tarifs_forfaits_saas_defaut() -> dict:
    return {
        "Gratuit": {"prix_mensuel_usd": 0, "quota_apprenants": 30},
        "Essentiel": {"prix_mensuel_usd": 79, "quota_apprenants": 300},
        "Croissance": {"prix_mensuel_usd": 199, "quota_apprenants": 2000},
        "Institutionnel": {"prix_mensuel_usd": 449, "quota_apprenants": None},
    }


def parametres_systeme_defaut() -> dict:
    return {
        "duree_essai_jours": 14,
        "devise_plateforme_defaut": "USD",
        "taille_max_televersement_mo": 25,
        "retention_audit_jours": 365,
        "delai_grace_retention_suppression_jours": 30,
        "politique_2fa_obligatoire": "OPTIONNELLE",
        "maintenance_mode": False,
    }


def modeles_messages_defaut() -> dict:
    return {
        "invitation": {
            "sujet": "Invitation à rejoindre {etablissement}",
            "corps": "Bonjour {nom}, activez votre compte sur {plateforme} avant 48 heures.",
        },
        "essai_bientot_expire": {
            "sujet": "Fin de période d'essai dans {jours_restants} jour(s)",
            "corps": "Votre établissement {etablissement} approche de la fin d'essai SaaS.",
        },
        "paiement_valide": {
            "sujet": "Paiement SaaS confirmé — {facture}",
            "corps": "Votre forfait {offre} a été renouvelé avec succès.",
        },
        "paiement_refuse": {
            "sujet": "Vérification paiement SaaS requise",
            "corps": "La référence {reference} n'a pas pu être validée : {motif}.",
        },
    }


def drapeaux_fonctionnalites_defaut() -> dict:
    return {
        "portail_parent_apprenant": True,
        "lms_campus_numerique": True,
        "verification_qr_publique": True,
        "assistant_ia": True,
        "mode_support_exceptionnel": True,
        "multi_campus_organisations": True,
        "codes_promo_saas": True,
    }


class ConfigurationPlateforme(models.Model):
    COULEURS_MARQUE = [
        ("indigo", "Indigo"),
        ("blue", "Bleu"),
        ("emerald", "Émeraude"),
        ("amber", "Ambre"),
        ("violet", "Violet"),
        ("slate", "Anthracite"),
    ]

    nom_plateforme = models.CharField(max_length=120, default="Klasik ERP")
    accroche_courte = models.CharField(max_length=160, default="SaaS Éducatif Multi-Établissements")
    slogan = models.CharField(max_length=240, blank=True, default="")
    titre_banniere = models.CharField(
        max_length=240,
        default="L’ERP éducatif mondial qui s’adapte automatiquement à votre institution.",
    )
    resume_pied_page = models.TextField(blank=True, default="")
    horaires_support = models.CharField(max_length=160, blank=True, default="")
    url_logo = models.TextField(blank=True, default="")
    initiales_logo = models.CharField(max_length=4, default="K")
    couleur_marque = models.CharField(max_length=20, choices=COULEURS_MARQUE, default="slate")
    courriel_support = models.EmailField(blank=True, default="")
    telephone_support = models.CharField(max_length=120, blank=True, default="")
    site_web = models.URLField(blank=True, default="")
    adresse_siege = models.CharField(max_length=240, blank=True, default="")
    entite_legale = models.CharField(max_length=160, blank=True, default="")
    autoriser_creation_autonome = models.BooleanField(default=True)
    tarifs_forfaits_usd = models.JSONField(default=tarifs_forfaits_saas_defaut)
    parametres_systeme = models.JSONField(default=parametres_systeme_defaut)
    modeles_messages = models.JSONField(default=modeles_messages_defaut)
    drapeaux_fonctionnalites = models.JSONField(default=drapeaux_fonctionnalites_defaut)
    mis_a_jour_le = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Configuration plateforme"
        verbose_name_plural = "Configurations plateforme"

    def __str__(self) -> str:
        return self.nom_plateforme


class OrganisationReseau(models.Model):
    """Réseau multi-campus / congrégation / groupe scolaire regroupant plusieurs établissements isolés."""

    id = models.CharField(max_length=64, primary_key=True)
    nom = models.CharField(max_length=180)
    code = models.CharField(max_length=24, unique=True)
    code_pays = models.CharField(max_length=8, default="INTL")
    courriel_contact = models.EmailField(blank=True, default="")
    telephone_contact = models.CharField(max_length=40, blank=True, default="")
    est_actif = models.BooleanField(default=True)
    cree_le = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["nom"]

    def __str__(self) -> str:
        return f"{self.nom} ({self.code})"


class Etablissement(models.Model):
    TYPES_ETABLISSEMENT = [
        ("PRO", "École Professionnelle / Centre de Formation"),
        ("SCOLAIRE", "Établissement Scolaire"),
        ("UNIVERSITE", "Université / Institut Supérieur"),
    ]
    ECHELLES = [(10, "/10"), (20, "/20"), (100, "/100")]
    COULEURS_ACCENT = [("amber", "Ambre"), ("blue", "Bleu"), ("violet", "Violet")]
    OFFRES_SAAS = [
        ("Gratuit", "Gratuit"),
        ("Essentiel", "Essentiel"),
        ("Croissance", "Croissance"),
        ("Institutionnel", "Institutionnel"),
    ]
    STATUTS_SAAS = [
        ("GRATUIT", "Gratuit"),
        ("ESSAI_14J", "Essai 14 jours"),
        ("PAYE", "Payé"),
        ("EN_ATTENTE_PAIEMENT", "En attente de paiement"),
    ]
    STATUTS_ETABLISSEMENT = [("ACTIF", "Actif"), ("SUSPENDU", "Suspendu")]

    id = models.CharField(max_length=64, primary_key=True)
    code = models.CharField(max_length=16)
    nom = models.CharField(max_length=200)
    nom_court = models.CharField(max_length=64)
    type = models.CharField(max_length=40)
    code_pays = models.CharField(max_length=8)  # ISO 3166-1 alpha-2 ou INTL
    nom_pays = models.CharField(max_length=120)
    fuseau_horaire = models.CharField(max_length=100, default="UTC")
    autorite_tutelle = models.CharField(max_length=180, default="Autorité nationale d’éducation")
    ville = models.CharField(max_length=120)
    adresse = models.CharField(max_length=255)
    telephone = models.CharField(max_length=40)
    courriel = models.EmailField()
    site_web = models.URLField(blank=True, default="")
    annee_academique = models.CharField(max_length=32)
    libelle_periode_courante = models.CharField(max_length=80)
    devise_defaut = models.CharField(max_length=8, default="USD")  # ISO 4217
    taux_change_usd = models.FloatField(default=132.0)
    format_matricule = models.CharField(max_length=64, default="ETB-{ANNEE}-{SEQ}")
    echelle_notation = models.IntegerField(choices=ECHELLES, default=20)
    note_passage = models.FloatField(default=10.0)
    couleur_accent = models.CharField(max_length=20, choices=COULEURS_ACCENT, default="blue")
    devise_etablissement = models.CharField(max_length=200, default="Savoir, Rigueur et Ouverture Mondiale")
    url_logo = models.TextField(blank=True, default="")
    titre_direction = models.CharField(max_length=80, default="Directeur d’établissement")
    nom_direction = models.CharField(max_length=120)
    code_sceau = models.CharField(max_length=64)
    services_actifs = models.JSONField(default=dict)
    surcharges_permissions = models.JSONField(default=dict, blank=True)
    offre_saas = models.CharField(max_length=24, choices=OFFRES_SAAS, default="Gratuit")
    statut_abonnement_saas = models.CharField(max_length=32, choices=STATUTS_SAAS, default="GRATUIT")
    date_fin_essai_saas = models.DateField(null=True, blank=True)
    date_expiration_abonnement = models.DateField(null=True, blank=True)
    reference_paiement_saas = models.CharField(max_length=120, blank=True, default="")
    moyen_paiement_saas = models.CharField(max_length=32, blank=True, default="")
    devise_paiement_saas = models.CharField(max_length=8, blank=True, default="")
    taux_change_paiement_saas = models.FloatField(null=True, blank=True)
    montant_paiement_saas = models.FloatField(null=True, blank=True)
    coordonnees_paiement_saas = models.CharField(max_length=255, blank=True, default="")
    date_paiement_saas = models.DateTimeField(null=True, blank=True)
    bloquer_documents_si_impaye = models.BooleanField(default=True)
    statut = models.CharField(max_length=16, choices=STATUTS_ETABLISSEMENT, default="ACTIF")
    motif_statut = models.TextField(blank=True, default="")
    est_supprime = models.BooleanField(default=False, db_index=True)
    supprime_le = models.DateTimeField(null=True, blank=True)
    purge_prevue_le = models.DateTimeField(null=True, blank=True)
    derniere_activite_le = models.DateTimeField(null=True, blank=True)
    quota_apprenants_personnalise = models.PositiveIntegerField(null=True, blank=True)
    modele_configuration_version = models.PositiveIntegerField(default=1)
    anomalies_detectees = models.JSONField(default=list, blank=True)
    id_organisation = models.ForeignKey(
        OrganisationReseau,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="etablissements",
    )
    proprietaire = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="etablissements_possedes",
    )
    cree_le = models.DateTimeField(auto_now_add=True)
    modifie_le = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["nom"]
        constraints = [
            models.CheckConstraint(
                check=models.Q(taux_change_usd__gt=0),
                name="etablissement_taux_change_positif",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.nom} ({self.code_pays})"


class CompteBancaire(models.Model):
    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        Etablissement,
        on_delete=models.CASCADE,
        related_name="comptes_bancaires",
    )
    nom_banque = models.CharField(max_length=120)
    numero_compte = models.CharField(max_length=80)
    devise = models.CharField(max_length=8)
    titulaire = models.CharField(max_length=160)
    par_defaut = models.BooleanField(default=False)
    actif = models.BooleanField(default=True)

    def __str__(self) -> str:
        return f"{self.nom_banque} · {self.devise}"


class TypeEtablissementConfig(models.Model):
    CATEGORIES = [
        ("PRO", "Formation professionnelle"),
        ("SCOLAIRE", "Scolaire"),
        ("UNIVERSITE", "Enseignement supérieur"),
    ]

    id = models.CharField(max_length=64, primary_key=True)
    code = models.CharField(max_length=40, unique=True)
    libelle = models.CharField(max_length=160)
    categorie_systeme = models.CharField(max_length=20, choices=CATEGORIES, default="SCOLAIRE")
    description = models.TextField(blank=True, default="")
    icone = models.CharField(max_length=40, default="Building2")
    couleur = models.CharField(max_length=24, default="blue")
    ordre = models.PositiveSmallIntegerField(default=10)
    est_actif = models.BooleanField(default=True)
    est_systeme = models.BooleanField(default=False)
    champs_metier_requis = models.JSONField(default=list, blank=True)

    class Meta:
        ordering = ["ordre", "libelle"]


class AutoriteTutelleConfig(models.Model):
    id = models.CharField(max_length=64, primary_key=True)
    code_pays = models.CharField(max_length=8, default="*")
    nom = models.CharField(max_length=180)
    sigle = models.CharField(max_length=40, blank=True, default="")
    site_web = models.URLField(blank=True, default="")
    est_actif = models.BooleanField(default=True)
    cree_le = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["code_pays", "nom"]


class ModeleConfigurationType(models.Model):
    id = models.CharField(max_length=64, primary_key=True)
    type_code = models.CharField(max_length=40, db_index=True)
    code_pays = models.CharField(max_length=8, default="*")
    version = models.PositiveIntegerField(default=1)
    nom = models.CharField(max_length=160)
    echelle_notation_defaut = models.IntegerField(default=20)
    note_passage_defaut = models.FloatField(default=10.0)
    modules_defaut = models.JSONField(default=dict, blank=True)
    modele_calendrier = models.JSONField(default=dict, blank=True)
    est_actif = models.BooleanField(default=True)
    modifie_le = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["type_code", "-version"]


class CodePromoSaas(models.Model):
    TYPES_REDUCTION = [
        ("POURCENTAGE", "Pourcentage (%)"),
        ("MONTANT_USD", "Montant fixe (USD)"),
    ]

    id = models.CharField(max_length=64, primary_key=True)
    code = models.CharField(max_length=40, unique=True)
    description = models.CharField(max_length=200, blank=True, default="")
    type_reduction = models.CharField(max_length=16, choices=TYPES_REDUCTION, default="POURCENTAGE")
    valeur = models.FloatField(default=0.0)
    offres_applicables = models.JSONField(default=list, blank=True)
    utilisations_max = models.PositiveIntegerField(null=True, blank=True)
    utilisations_actuelles = models.PositiveIntegerField(default=0)
    expire_le = models.DateField(null=True, blank=True)
    est_actif = models.BooleanField(default=True)
    cree_le = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-cree_le"]


class PaiementSaas(models.Model):
    STATUTS = [
        ("EN_ATTENTE", "En attente de validation"),
        ("VALIDE", "Validé"),
        ("REFUSE", "Refusé"),
        ("REMBOURSE", "Remboursé"),
    ]

    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        Etablissement,
        on_delete=models.CASCADE,
        related_name="paiements_saas",
    )
    idempotency_key = models.CharField(max_length=128, null=True, blank=True, unique=True)
    checkout_url = models.TextField(blank=True, default="")
    offre_saas = models.CharField(max_length=24)
    moyen_paiement_saas = models.CharField(max_length=32)
    reference_paiement = models.CharField(max_length=120, db_index=True)
    devise = models.CharField(max_length=8, default="USD")
    taux_change_usd = models.FloatField(default=1.0)
    montant_usd_brut = models.FloatField(default=0.0)
    reduction_usd = models.FloatField(default=0.0)
    montant_usd_net = models.FloatField(default=0.0)
    montant_devise_paiement = models.FloatField(default=0.0)
    code_promo = models.CharField(max_length=40, blank=True, default="")
    statut = models.CharField(max_length=16, choices=STATUTS, default="EN_ATTENTE")
    motif_decision = models.TextField(blank=True, default="")
    reference_doublon_detectee = models.BooleanField(default=False)
    cree_par = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="paiements_saas_soumis",
    )
    valide_par = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="paiements_saas_valides",
    )
    cree_le = models.DateTimeField(auto_now_add=True)
    traite_le = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-cree_le"]
        indexes = [
            models.Index(fields=["statut", "cree_le"]),
        ]


class DonPlateforme(models.Model):
    MOYENS_PAIEMENT = [
        ("CARTE_BANCAIRE", "Carte bancaire"),
        ("PAYPAL", "PayPal"),
        ("APPLE_PAY", "Apple Pay"),
        ("GOOGLE_PAY", "Google Pay"),
        ("MONCASH", "MonCash"),
        ("NATCASH_AGENT", "Natcash"),
        ("SOGEBANK_GDS", "Sogebank HTG"),
        ("SOGEBANK_US", "Sogebank USD"),
        ("UNIBANK_USD", "Unibank USD"),
        ("UNIBANK_GDS", "Unibank HTG"),
        ("ZELLE_USD", "Zelle"),
    ]
    DEVISES = [("USD", "USD"), ("HTG", "HTG")]
    STATUTS = [
        ("EN_ATTENTE", "En attente de vérification"),
        ("VALIDE", "Validé"),
        ("REFUSE", "Refusé"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    donateur = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="dons_plateforme",
    )
    nom_donateur = models.CharField(max_length=160, default="Contributeur solidaire")
    courriel_donateur = models.EmailField(blank=True, default="")
    libelle_objet = models.CharField(max_length=500, blank=True, default="")
    moyen_paiement = models.CharField(max_length=32, choices=MOYENS_PAIEMENT)
    reference_transaction = models.CharField(max_length=120, db_index=True)
    montant_usd = models.DecimalField(max_digits=12, decimal_places=2)
    montant_converti = models.DecimalField(max_digits=14, decimal_places=2)
    devise = models.CharField(max_length=8, choices=DEVISES, default="USD")
    taux_change_usd = models.DecimalField(max_digits=14, decimal_places=6, default=1)
    statut = models.CharField(max_length=16, choices=STATUTS, default="EN_ATTENTE")
    mode_test = models.BooleanField(default=False)
    cree_le = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-cree_le"]
        indexes = [
            models.Index(fields=["donateur", "-cree_le"]),
            models.Index(fields=["statut", "-cree_le"]),
        ]


class FactureSaas(models.Model):
    STATUTS = [
        ("PAYEE", "Payée"),
        ("EN_ATTENTE", "En attente"),
        ("REMBOURSEE", "Remboursée"),
        ("ANNULEE", "Annulée"),
    ]

    id = models.CharField(max_length=64, primary_key=True)
    numero_facture = models.CharField(max_length=48, unique=True)
    id_etablissement = models.ForeignKey(
        Etablissement,
        on_delete=models.CASCADE,
        related_name="factures_saas",
    )
    id_paiement = models.OneToOneField(
        PaiementSaas,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="facture",
    )
    offre_saas = models.CharField(max_length=24)
    periode_debut = models.DateField()
    periode_fin = models.DateField()
    montant_usd = models.FloatField(default=0.0)
    devise = models.CharField(max_length=8, default="USD")
    montant_devise = models.FloatField(default=0.0)
    statut = models.CharField(max_length=16, choices=STATUTS, default="PAYEE")
    cree_le = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-cree_le"]


class JournalAuditPlateforme(models.Model):
    """Audit immuable des actions opérateur SaaS (Super-Admin / Support / Finance / Technique)."""

    id = models.CharField(max_length=64, primary_key=True)
    acteur = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="audits_plateforme",
    )
    acteur_courriel = models.CharField(max_length=160)
    role_plateforme = models.CharField(max_length=32, default="SUPER_ADMIN")
    action = models.CharField(max_length=200)
    cible_type = models.CharField(max_length=64)
    cible_id = models.CharField(max_length=80)
    motif = models.TextField(blank=True, default="")
    details = models.JSONField(default=dict, blank=True)
    adresse_ip = models.GenericIPAddressField(null=True, blank=True)
    horodatage = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-horodatage"]
        indexes = [
            models.Index(fields=["cible_type", "horodatage"]),
        ]


class SessionSupportExceptionnel(models.Model):
    """Délégation d'accès support limitée dans le temps, approuvée par l'établissement et strictement en lecture seule."""

    STATUTS = [
        ("EN_ATTENTE", "En attente d'accord établissement"),
        ("ACTIVE", "Active (lecture seule)"),
        ("EXPIREE", "Expirée"),
        ("REVOQUEE", "Révoquée"),
    ]

    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        Etablissement,
        on_delete=models.CASCADE,
        related_name="sessions_support",
    )
    admin_support = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="demandes_support_emises",
    )
    approuve_par = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="sessions_support_approuvees",
    )
    motif = models.TextField()
    statut = models.CharField(max_length=16, choices=STATUTS, default="EN_ATTENTE")
    duree_minutes = models.PositiveIntegerField(default=60)
    cree_le = models.DateTimeField(auto_now_add=True)
    approuvee_le = models.DateTimeField(null=True, blank=True)
    expire_le = models.DateTimeField(null=True, blank=True)
    revoquee_le = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-cree_le"]
        indexes = [
            models.Index(fields=["admin_support", "id_etablissement", "statut"]),
        ]


class TicketSupportPlateforme(models.Model):
    CATEGORIES = [
        ("FACTURATION", "Facturation SaaS"),
        ("TECHNIQUE", "Incident technique"),
        ("CONFIGURATION", "Configuration / Modules"),
        ("ACCES", "Accès & Sécurité"),
    ]
    PRIORITES = [
        ("BASSE", "Basse"),
        ("NORMALE", "Normale"),
        ("HAUTE", "Haute"),
        ("CRITIQUE", "Critique"),
    ]
    STATUTS = [
        ("OUVERT", "Ouvert"),
        ("EN_COURS", "En cours"),
        ("RESOLU", "Résolu"),
        ("FERME", "Fermé"),
    ]

    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        Etablissement,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="tickets_support",
    )
    cree_par = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="tickets_support_crees",
    )
    sujet = models.CharField(max_length=180)
    categorie = models.CharField(max_length=24, choices=CATEGORIES, default="TECHNIQUE")
    priorite = models.CharField(max_length=16, choices=PRIORITES, default="NORMALE")
    statut = models.CharField(max_length=16, choices=STATUTS, default="OUVERT")
    message_initial = models.TextField()
    reponse_plateforme = models.TextField(blank=True, default="")
    assigne_a = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="tickets_support_assignes",
    )
    cree_le = models.DateTimeField(auto_now_add=True)
    mis_a_jour_le = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-cree_le"]


class AnnonceGlobalePlateforme(models.Model):
    NIVEAUX = [
        ("INFO", "Information"),
        ("ALERTE", "Alerte"),
        ("MAINTENANCE", "Maintenance"),
    ]

    id = models.CharField(max_length=64, primary_key=True)
    titre = models.CharField(max_length=180)
    contenu = models.TextField()
    niveau = models.CharField(max_length=16, choices=NIVEAUX, default="INFO")
    cible_pays = models.CharField(max_length=16, default="*")
    cible_offre = models.CharField(max_length=32, default="*")
    est_active = models.BooleanField(default=True)
    date_debut = models.DateTimeField(auto_now_add=True)
    date_fin = models.DateTimeField(null=True, blank=True)
    cree_le = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-cree_le"]


class EvenementFunnelCreation(models.Model):
    """Télémétrie anonyme des étapes de l'assistant de déploiement d'établissement."""

    ACTIONS = [
        ("ENTREE", "Entrée étape"),
        ("VALIDATION", "Étape validée"),
        ("ABANDON", "Abandon"),
        ("TERMINEE", "Déploiement terminé"),
    ]

    id_session_navigateur = models.CharField(max_length=80, db_index=True)
    etape = models.PositiveSmallIntegerField(default=1)
    action = models.CharField(max_length=16, choices=ACTIONS, default="ENTREE")
    type_etablissement = models.CharField(max_length=40, blank=True, default="")
    code_pays = models.CharField(max_length=8, blank=True, default="")
    offre_saas = models.CharField(max_length=24, blank=True, default="")
    horodatage = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-horodatage"]


class SauvegardeTenantLog(models.Model):
    """Journal d'exports RGPD / sauvegardes isolées et purges planifiées."""

    OPERATIONS = [
        ("EXPORT_JSON", "Export sauvegarde structurée (JSON)"),
        ("EXPORT_METADONNEES", "Export métadonnées établissement"),
        ("PURGE_RGPD", "Purge définitive post-rétention"),
    ]
    STATUTS = [
        ("TERMINEE", "Terminée"),
        ("ECHOUEE", "Échouée"),
    ]

    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        Etablissement,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="sauvegardes_logs",
    )
    type_operation = models.CharField(max_length=24, choices=OPERATIONS, default="EXPORT_JSON")
    statut = models.CharField(max_length=16, choices=STATUTS, default="TERMINEE")
    taille_octets = models.PositiveBigIntegerField(default=0)
    declenche_par = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="sauvegardes_declenchees",
    )
    note = models.CharField(max_length=240, blank=True, default="")
    cree_le = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-cree_le"]
