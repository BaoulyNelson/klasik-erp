"""Modèles Campus Numérique / LMS : ressources, devoirs et remises."""
from django.db import models


class RessourcePedagogiqueLms(models.Model):
    TYPES = [
        ("Cours PDF", "Cours PDF"),
        ("Vidéo / Replay", "Vidéo / Replay"),
        ("Lien Visio", "Lien Visio"),
        ("Support TP / Quiz", "Support TP / Quiz"),
    ]

    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="ressources_lms",
    )
    id_unite = models.ForeignKey("scolarite.UniteAcademique", on_delete=models.CASCADE)
    id_element = models.ForeignKey("pedagogie.ElementPedagogique", on_delete=models.CASCADE)
    titre = models.CharField(max_length=200)
    type_ressource = models.CharField(max_length=32, choices=TYPES)
    url_ou_code = models.TextField()
    nom_fichier = models.CharField(max_length=200, blank=True, default="")
    publie_le = models.DateField()
    nom_auteur = models.CharField(max_length=160)


class DevoirLms(models.Model):
    TYPES = [
        ("Devoir", "Devoir"),
        ("Questionnaire", "Questionnaire"),
        ("Question", "Question"),
        ("Projet", "Projet"),
    ]
    STATUTS = [("OUVERT", "Ouvert"), ("CLOTURE", "Clôturé"), ("BROUILLON", "Brouillon")]

    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="devoirs_lms",
    )
    id_unite = models.ForeignKey("scolarite.UniteAcademique", on_delete=models.CASCADE)
    id_element = models.ForeignKey("pedagogie.ElementPedagogique", on_delete=models.CASCADE)
    titre = models.CharField(max_length=200)
    type_devoir = models.CharField(max_length=24, choices=TYPES, default="Devoir")
    theme_ou_chapitre = models.CharField(max_length=160, blank=True, default="")
    consignes = models.TextField(blank=True, default="")
    date_limite = models.DateField()
    points_max = models.FloatField(default=20.0)
    statut = models.CharField(max_length=16, choices=STATUTS, default="OUVERT")
    pieces_jointes = models.JSONField(default=list, blank=True)
    criteres_grille = models.JSONField(default=list, blank=True)
    commentaires_classe = models.JSONField(default=list, blank=True)


class RemiseDevoirLms(models.Model):
    STATUTS = [
        ("ASSIGNE", "Assigné"),
        ("REMIS", "Remis"),
        ("RENDU_EN_RETARD", "Rendu en retard"),
        ("EVALUE", "Évalué"),
        ("A_REVOIR", "À revoir"),
    ]

    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="remises_lms",
    )
    id_devoir = models.ForeignKey(DevoirLms, on_delete=models.CASCADE, related_name="remises")
    id_apprenant = models.ForeignKey("scolarite.Apprenant", on_delete=models.CASCADE)
    statut = models.CharField(max_length=24, choices=STATUTS, default="ASSIGNE")
    remis_le = models.DateTimeField(null=True, blank=True)
    lien_ou_fichier = models.TextField(blank=True, default="")
    nom_fichier = models.CharField(max_length=200, blank=True, default="")
    id_fichier_local = models.CharField(max_length=120, blank=True, default="")
    taille_octets = models.PositiveBigIntegerField(null=True, blank=True)
    type_mime = models.CharField(max_length=120, blank=True, default="")
    pieces_remises = models.JSONField(default=list, blank=True)
    commentaire_apprenant = models.TextField(blank=True, default="")
    note_attribuee = models.FloatField(null=True, blank=True)
    points_par_critere = models.JSONField(default=dict, blank=True)
    commentaire_enseignant = models.TextField(blank=True, default="")
    evalue_le = models.DateTimeField(null=True, blank=True)
    evalue_par = models.CharField(max_length=160, blank=True, default="")
    synchronise_bulletin = models.BooleanField(default=False)
