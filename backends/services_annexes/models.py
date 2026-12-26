"""Modèles services annexes : bibliothèque, infirmerie, discipline, cantine/transport, inventaire, anciens, congés."""
from django.db import models


class LivreBibliotheque(models.Model):
    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="livres_bibliotheque",
    )
    isbn = models.CharField(max_length=40, blank=True, default="")
    titre = models.CharField(max_length=200)
    auteur = models.CharField(max_length=160)
    categorie = models.CharField(max_length=80)
    exemplaires_totaux = models.PositiveIntegerField(default=1)
    exemplaires_disponibles = models.PositiveIntegerField(default=1)
    cote_rayonnage = models.CharField(max_length=40, blank=True, default="")
    emplacement = models.CharField(max_length=120, blank=True, default="")
    editeur = models.CharField(max_length=120, blank=True, default="")
    annee_edition = models.CharField(max_length=16, blank=True, default="")
    type_support = models.CharField(max_length=48, default="Ouvrage papier")
    resume = models.TextField(blank=True, default="")


class EmpruntBibliotheque(models.Model):
    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="emprunts_bibliotheque",
    )
    id_livre = models.ForeignKey(LivreBibliotheque, on_delete=models.CASCADE)
    id_apprenant = models.ForeignKey("scolarite.Apprenant", on_delete=models.CASCADE)
    emprunte_le = models.DateField()
    retour_prevu_le = models.DateField()
    retourne_le = models.DateField(null=True, blank=True)
    etat_retour = models.CharField(max_length=32, blank=True, default="")
    prolongation_compteur = models.PositiveIntegerField(default=0)
    remarque = models.TextField(blank=True, default="")


class VisiteInfirmerie(models.Model):
    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="visites_infirmerie",
    )
    id_apprenant = models.ForeignKey("scolarite.Apprenant", on_delete=models.CASCADE)
    date = models.DateField()
    motif = models.CharField(max_length=200)
    soin_apporte = models.TextField()
    note_allergies = models.TextField(blank=True, default="")
    nom_infirmier = models.CharField(max_length=160)


class IncidentDiscipline(models.Model):
    GRAVITES = [("Mineur", "Mineur"), ("Moyen", "Moyen"), ("Grave", "Grave")]

    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="incidents_discipline",
    )
    id_apprenant = models.ForeignKey("scolarite.Apprenant", on_delete=models.CASCADE)
    date = models.DateField()
    gravite = models.CharField(max_length=16, choices=GRAVITES)
    description = models.TextField()
    sanction = models.CharField(max_length=160)
    parent_notifie = models.BooleanField(default=False)


class AbonnementService(models.Model):
    TYPES = [
        ("Cantine", "Cantine"),
        ("Transport", "Transport"),
        ("Uniforme & Fournitures", "Uniforme & Fournitures"),
    ]

    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="abonnements_services",
    )
    id_apprenant = models.ForeignKey("scolarite.Apprenant", on_delete=models.CASCADE)
    type_service = models.CharField(max_length=40, choices=TYPES)
    tarif_mensuel_ou_annuel_htg = models.FloatField(default=0.0)
    actif = models.BooleanField(default=True)
    ligne_ou_formule = models.CharField(max_length=160)


class ArticleInventaire(models.Model):
    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="inventaire",
    )
    code = models.CharField(max_length=32)
    nom = models.CharField(max_length=160)
    categorie = models.CharField(max_length=48)
    quantite = models.PositiveIntegerField(default=1)
    quantite_disponible = models.PositiveIntegerField(default=1)
    seuil_alerte = models.PositiveIntegerField(default=1)
    etat = models.CharField(max_length=32, default="Bon état")
    emplacement = models.CharField(max_length=120)
    numero_serie = models.CharField(max_length=120, blank=True, default="")
    date_verification = models.DateField(null=True, blank=True)
    notes_maintenance = models.TextField(blank=True, default="")


class PretMateriel(models.Model):
    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="prets_materiels",
    )
    id_article = models.ForeignKey(ArticleInventaire, on_delete=models.CASCADE)
    quantite = models.PositiveIntegerField(default=1)
    type_emprunteur = models.CharField(max_length=32)
    id_apprenant = models.ForeignKey(
        "scolarite.Apprenant", null=True, blank=True, on_delete=models.SET_NULL
    )
    id_enseignant = models.ForeignKey(
        "scolarite.PersonnelEnseignant", null=True, blank=True, on_delete=models.SET_NULL
    )
    emprunteur_nom = models.CharField(max_length=160)
    remis_le = models.DateField()
    retour_prevu_le = models.DateField()
    retourne_le = models.DateField(null=True, blank=True)
    etat_retour = models.CharField(max_length=32, blank=True, default="")
    remarque = models.TextField(blank=True, default="")


class FicheAncienEtudiant(models.Model):
    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="anciens_etudiants",
    )
    nom_complet = models.CharField(max_length=160)
    promotion = models.CharField(max_length=32)
    nom_unite = models.CharField(max_length=160)
    poste_actuel = models.CharField(max_length=160)
    employeur = models.CharField(max_length=160)
    ville = models.CharField(max_length=120)
    telephone = models.CharField(max_length=40)


class DemandeConge(models.Model):
    STATUTS = [("EN_ATTENTE", "En attente"), ("APPROUVE", "Approuvé"), ("REFUSE", "Refusé")]

    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="demandes_conge",
    )
    nom_personnel = models.CharField(max_length=160)
    libelle_role = models.CharField(max_length=120)
    type_conge = models.CharField(max_length=64)
    date_debut = models.DateField()
    date_fin = models.DateField()
    motif = models.TextField()
    statut = models.CharField(max_length=16, choices=STATUTS, default="EN_ATTENTE")
    demande_le = models.DateField()
    traite_par = models.CharField(max_length=160, blank=True, default="")
