"""Modèles scolaires : unités, apprenants, tuteurs, inscriptions, enseignants, stages, soutenances, badges."""
from django.db import models


class UniteAcademique(models.Model):
    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="unites",
    )
    code = models.CharField(max_length=32)
    nom = models.CharField(max_length=160)
    categorie = models.CharField(max_length=120)
    niveau_ou_duree = models.CharField(max_length=64)
    indication_horaire = models.CharField(max_length=120, blank=True, default="")
    capacite = models.PositiveIntegerField(default=35)
    frais_scolarite_htg = models.FloatField(default=0.0)
    frais_inscription_htg = models.FloatField(default=0.0)
    repartition_facturation = models.CharField(max_length=120, default="Par période")
    responsable_nom = models.CharField(max_length=160, blank=True, default="")

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=models.Q(frais_scolarite_htg__gte=0) & models.Q(frais_inscription_htg__gte=0),
                name="unite_frais_non_negatifs",
            ),
            models.CheckConstraint(
                condition=models.Q(capacite__gte=1),
                name="unite_capacite_positive",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.code} — {self.nom}"


class Apprenant(models.Model):
    SEXES = [("F", "Féminin"), ("M", "Masculin")]
    STATUTS = [
        ("ACTIF", "Actif"),
        ("EN_STAGE", "En stage"),
        ("DIPLOME", "Diplômé"),
        ("SUSPENDU", "Suspendu"),
        ("REDOUBLANT", "Redoublant"),
    ]
    STATUTS_PAIEMENT = [("A_JOUR", "À jour"), ("PARTIEL", "Partiel"), ("EN_RETARD", "En retard")]

    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="apprenants",
    )
    matricule = models.CharField(max_length=64)
    prenom = models.CharField(max_length=120)
    nom = models.CharField(max_length=120)
    sexe = models.CharField(max_length=1, choices=SEXES)
    date_naissance = models.DateField()
    lieu_naissance = models.CharField(max_length=120)
    telephone = models.CharField(max_length=40)
    courriel = models.EmailField(blank=True, default="")
    adresse = models.CharField(max_length=255)
    id_unite = models.ForeignKey(
        UniteAcademique,
        on_delete=models.PROTECT,
        related_name="apprenants",
    )
    libelle_niveau = models.CharField(max_length=80)
    date_inscription = models.DateField()
    indice_etape = models.PositiveSmallIntegerField(default=1)
    statut = models.CharField(max_length=20, choices=STATUTS, default="ACTIF")
    total_du_htg = models.FloatField(default=0.0)
    total_paye_htg = models.FloatField(default=0.0)
    statut_paiement = models.CharField(max_length=16, choices=STATUTS_PAIEMENT, default="PARTIEL")
    moyenne_generale = models.FloatField(default=0.0)
    taux_assiduite = models.FloatField(default=100.0)
    credits_acquis = models.IntegerField(null=True, blank=True)
    credits_requis = models.IntegerField(null=True, blank=True)
    pourcentage_bourse = models.FloatField(default=0.0)
    nationalite = models.CharField(max_length=120, blank=True, default="")
    mobilite_internationale = models.BooleanField(default=False)
    reference_visa_passeport = models.CharField(max_length=120, blank=True, default="")
    entreprise_stage = models.CharField(max_length=160, blank=True, default="")
    url_photo = models.TextField(blank=True, default="")
    dossier_complet = models.BooleanField(default=False)
    pieces_manquantes = models.JSONField(default=list, blank=True)
    tuteurs = models.JSONField(default=list, blank=True)
    echeancier = models.JSONField(default=list, blank=True)

    class Meta:
        unique_together = [("id_etablissement", "matricule")]

    def __str__(self) -> str:
        return f"{self.matricule} — {self.prenom} {self.nom}"


class InscriptionApprenant(models.Model):
    TYPES = [("NOUVELLE", "Nouvelle"), ("REINSCRIPTION", "Réinscription")]
    STATUTS = [("VALIDEE", "Validée"), ("ANNULEE", "Annulée"), ("ARCHIVEE", "Archivée")]

    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="inscriptions",
    )
    id_apprenant = models.ForeignKey(
        Apprenant,
        on_delete=models.PROTECT,
        related_name="inscriptions",
    )
    numero_inscription = models.CharField(max_length=64)
    annee_academique = models.CharField(max_length=32)
    libelle_periode = models.CharField(max_length=80)
    id_unite = models.ForeignKey(
        UniteAcademique,
        on_delete=models.PROTECT,
        related_name="inscriptions",
    )
    libelle_niveau = models.CharField(max_length=80)
    type_inscription = models.CharField(max_length=20, choices=TYPES, default="NOUVELLE")
    date_inscription = models.DateField()
    statut_inscription = models.CharField(max_length=20, choices=STATUTS, default="VALIDEE")
    montant_brut_htg = models.FloatField(default=0.0)
    pourcentage_bourse = models.FloatField(default=0.0)
    montant_net_htg = models.FloatField(default=0.0)
    pieces_fournies = models.JSONField(default=list, blank=True)
    option_cantine = models.BooleanField(default=False)
    option_transport = models.BooleanField(default=False)
    motif_statut = models.TextField(blank=True, default="")
    observations = models.TextField(blank=True, default="")
    cree_le = models.DateTimeField(auto_now_add=True)
    modifie_le = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["id_etablissement", "numero_inscription"],
                name="unique_inscription_numero_par_etablissement",
            )
        ]

    def __str__(self) -> str:
        return f"{self.numero_inscription} ({self.statut_inscription})"


class PersonnelEnseignant(models.Model):
    CONTRATS = [
        ("CDI / Temps plein", "CDI / Temps plein"),
        ("Vacation horaire", "Vacation horaire"),
        ("Contractuel", "Contractuel"),
    ]

    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="enseignants",
    )
    code = models.CharField(max_length=32)
    nom_complet = models.CharField(max_length=160)
    specialite = models.CharField(max_length=160)
    type_contrat = models.CharField(max_length=32, choices=CONTRATS)
    telephone = models.CharField(max_length=40)
    courriel = models.EmailField()
    unites_assignees = models.ManyToManyField(UniteAcademique, blank=True, related_name="enseignants")
    elements_assignes = models.ManyToManyField(
        "pedagogie.ElementPedagogique",
        blank=True,
        related_name="enseignants_assignes",
    )
    heures_mensuelles = models.FloatField(default=0.0)
    taux_horaire_ou_mensuel_htg = models.FloatField(default=0.0)

    def __str__(self) -> str:
        return f"{self.code} — {self.nom_complet}"


class PartenaireStage(models.Model):
    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="partenaires_stages",
    )
    nom_entreprise = models.CharField(max_length=160)
    secteur = models.CharField(max_length=120)
    ville = models.CharField(max_length=120)
    nom_tuteur = models.CharField(max_length=160)
    telephone = models.CharField(max_length=40)
    places_disponibles = models.PositiveIntegerField(default=1)
    stagiaires_actifs = models.PositiveIntegerField(default=0)


class SoutenanceMemoire(models.Model):
    STATUTS = [("PLANIFIEE", "Planifiée"), ("SOUTENUE", "Soutenue"), ("AJOURNEE", "Ajournée")]

    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="soutenances",
    )
    id_apprenant = models.ForeignKey(Apprenant, on_delete=models.PROTECT, related_name="soutenances")
    titre = models.CharField(max_length=240)
    nom_directeur_memoire = models.CharField(max_length=160)
    membres_jury = models.TextField()
    date_soutenance = models.DateField()
    note = models.FloatField(null=True, blank=True)
    statut = models.CharField(max_length=16, choices=STATUTS, default="PLANIFIEE")


class AttributionBadge(models.Model):
    CATEGORIES = [
        ("Excellence", "Excellence"),
        ("Assiduité", "Assiduité"),
        ("Leadership", "Leadership"),
        ("Compétence", "Compétence"),
    ]

    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="badges_attribues",
    )
    id_apprenant = models.ForeignKey(Apprenant, on_delete=models.PROTECT, related_name="badges")
    titre_badge = models.CharField(max_length=160)
    categorie = models.CharField(max_length=32, choices=CATEGORIES)
    attribue_le = models.DateField()
    attribue_par = models.CharField(max_length=160)
