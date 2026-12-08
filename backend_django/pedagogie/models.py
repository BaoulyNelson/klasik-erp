"""Modèles pédagogiques : éléments/matières, notes verrouillables, présences, emplois du temps, calendrier."""
from django.db import models


class ElementPedagogique(models.Model):
    NATURES = [
        ("MODULE_PRATIQUE", "Module pratique"),
        ("MODULE_THEORIQUE", "Module théorique"),
        ("MATIERE", "Matière scolaire"),
        ("UE", "Unité d’enseignement (UE)"),
    ]

    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="elements_pedagogiques",
    )
    id_unite = models.ForeignKey(
        "scolarite.UniteAcademique",
        on_delete=models.CASCADE,
        related_name="elements",
    )
    code = models.CharField(max_length=32)
    nom = models.CharField(max_length=160)
    nature = models.CharField(max_length=24, choices=NATURES)
    coefficient_ou_credits = models.FloatField(default=1.0)
    volume_horaire_total = models.PositiveIntegerField(default=30)
    id_enseignant = models.ForeignKey(
        "scolarite.PersonnelEnseignant",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="elements_principaux",
    )
    libelle_periode = models.CharField(max_length=80)

    def __str__(self) -> str:
        return f"{self.code} — {self.nom}"


class NoteEvaluation(models.Model):
    TYPES = [
        ("Devoir", "Devoir"),
        ("Contrôle", "Contrôle"),
        ("Examen", "Examen"),
        ("Pratique", "Pratique"),
        ("Rattrapage", "Rattrapage"),
    ]

    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="notes",
    )
    id_apprenant = models.ForeignKey(
        "scolarite.Apprenant",
        on_delete=models.CASCADE,
        related_name="notes",
    )
    id_element = models.ForeignKey(
        ElementPedagogique,
        on_delete=models.CASCADE,
        related_name="notes",
    )
    libelle_periode = models.CharField(max_length=80)
    type_evaluation = models.CharField(max_length=24, choices=TYPES)
    note = models.FloatField()
    note_maximale = models.FloatField(default=20.0)
    verrouillee = models.BooleanField(default=False)
    enregistree_le = models.DateTimeField(auto_now_add=True)


class PresenceEnregistree(models.Model):
    STATUTS = [
        ("PRESENT", "Présent"),
        ("ABSENT", "Absent"),
        ("RETARD", "Retard"),
        ("EXCUSE", "Excusé"),
    ]

    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="presences",
    )
    id_apprenant = models.ForeignKey(
        "scolarite.Apprenant",
        on_delete=models.CASCADE,
        related_name="presences",
    )
    id_unite = models.ForeignKey(
        "scolarite.UniteAcademique",
        on_delete=models.CASCADE,
        related_name="presences",
    )
    date = models.DateField()
    statut = models.CharField(max_length=16, choices=STATUTS)
    observation = models.TextField(blank=True, default="")


class CreneauEmploiDuTemps(models.Model):
    JOURS = [
        ("Lundi", "Lundi"),
        ("Mardi", "Mardi"),
        ("Mercredi", "Mercredi"),
        ("Jeudi", "Jeudi"),
        ("Vendredi", "Vendredi"),
        ("Samedi", "Samedi"),
    ]

    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="emplois_du_temps",
    )
    id_unite = models.ForeignKey(
        "scolarite.UniteAcademique",
        on_delete=models.CASCADE,
        related_name="creneaux",
    )
    id_element = models.ForeignKey(
        ElementPedagogique,
        on_delete=models.CASCADE,
        related_name="creneaux",
    )
    id_enseignant = models.ForeignKey(
        "scolarite.PersonnelEnseignant",
        on_delete=models.CASCADE,
        related_name="creneaux",
    )
    salle = models.CharField(max_length=80)
    jour_semaine = models.CharField(max_length=16, choices=JOURS)
    heure_debut = models.CharField(max_length=8)
    heure_fin = models.CharField(max_length=8)


class EntreeCahierTextes(models.Model):
    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="cahiers_textes",
    )
    id_unite = models.ForeignKey("scolarite.UniteAcademique", on_delete=models.CASCADE)
    id_element = models.ForeignKey(ElementPedagogique, on_delete=models.CASCADE)
    nom_enseignant = models.CharField(max_length=160)
    date = models.DateField()
    sujet = models.CharField(max_length=240)
    devoir_donne = models.TextField(blank=True, default="")


class EvenementCalendrierAcademique(models.Model):
    TYPES = [
        ("ANNEE_LIMITE", "Ouverture / Clôture d’année"),
        ("PERIODE", "Période / Trimestre / Semestre"),
        ("EXAMEN", "Examens / Évaluations"),
        ("CONGE", "Congé"),
        ("FERIE", "Jour férié"),
        ("EVENEMENT", "Événement académique"),
        ("ECHEANCE", "Échéance"),
    ]

    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="evenements_calendrier",
    )
    type = models.CharField(max_length=24, choices=TYPES)
    titre = models.CharField(max_length=200)
    date_debut = models.DateField()
    date_fin = models.DateField(null=True, blank=True)
    concerne_unites = models.CharField(max_length=160, blank=True, default="")
    description = models.TextField(blank=True, default="")
