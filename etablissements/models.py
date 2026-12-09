"""Modèles ConfigurationPlateforme, Etablissement et CompteBancaire."""
from django.conf import settings
from django.db import models


def tarifs_forfaits_saas_defaut() -> dict:
    return {
        "Gratuit": {"prix_mensuel_usd": 0, "quota_apprenants": 30},
        "Essentiel": {"prix_mensuel_usd": 79, "quota_apprenants": 300},
        "Croissance": {"prix_mensuel_usd": 199, "quota_apprenants": 2000},
        "Institutionnel": {"prix_mensuel_usd": 449, "quota_apprenants": None},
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
    mis_a_jour_le = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Configuration plateforme"
        verbose_name_plural = "Configurations plateforme"

    def __str__(self) -> str:
        return self.nom_plateforme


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
    type = models.CharField(max_length=20, choices=TYPES_ETABLISSEMENT)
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
    offre_saas = models.CharField(max_length=24, choices=OFFRES_SAAS, default="Gratuit")
    statut_abonnement_saas = models.CharField(max_length=32, choices=STATUTS_SAAS, default="GRATUIT")
    date_fin_essai_saas = models.DateField(null=True, blank=True)
    reference_paiement_saas = models.CharField(max_length=120, blank=True, default="")
    moyen_paiement_saas = models.CharField(max_length=32, blank=True, default="")
    devise_paiement_saas = models.CharField(max_length=8, blank=True, default="")
    taux_change_paiement_saas = models.FloatField(null=True, blank=True)
    montant_paiement_saas = models.FloatField(null=True, blank=True)
    coordonnees_paiement_saas = models.CharField(max_length=255, blank=True, default="")
    date_paiement_saas = models.DateTimeField(null=True, blank=True)
    bloquer_documents_si_impaye = models.BooleanField(default=True)
    statut = models.CharField(max_length=16, choices=STATUTS_ETABLISSEMENT, default="ACTIF")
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
                condition=models.Q(taux_change_usd__gt=0),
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
