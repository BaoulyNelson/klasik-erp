"""Modèles communication : annonces, actualités, messagerie directe et notifications."""
from django.db import models


class MessageCommunication(models.Model):
    CANAUX = [
        ("Interne", "Interne"),
        ("SMS", "SMS"),
        ("WhatsApp", "WhatsApp"),
        ("Courriel", "Courriel"),
    ]

    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="messages_communication",
    )
    titre = models.CharField(max_length=200)
    contenu = models.TextField()
    canal = models.CharField(max_length=24, choices=CANAUX, default="Interne")
    audience = models.CharField(max_length=120)
    envoye_le = models.DateTimeField(auto_now_add=True)
    envoye_par = models.CharField(max_length=160)
    nombre_destinataires = models.PositiveIntegerField(default=0)


class ArticleActualite(models.Model):
    CATEGORIES = [
        ("Événement", "Événement"),
        ("Académique", "Académique"),
        ("Vie du campus", "Vie du campus"),
        ("Urgent", "Urgent"),
    ]
    AUDIENCES = [
        ("Tous", "Tous"),
        ("Parents", "Parents"),
        ("Apprenants", "Apprenants"),
        ("Personnel", "Personnel"),
    ]

    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="articles_actualites",
    )
    titre = models.CharField(max_length=200)
    categorie = models.CharField(max_length=32, choices=CATEGORIES)
    resume = models.TextField()
    contenu = models.TextField()
    publie_le = models.DateField()
    date_evenement = models.DateField(null=True, blank=True)
    lieu = models.CharField(max_length=160, blank=True, default="")
    nom_auteur = models.CharField(max_length=160)
    epingle = models.BooleanField(default=False)
    audience = models.CharField(max_length=24, choices=AUDIENCES, default="Tous")


class FilDiscussionDirecte(models.Model):
    CATEGORIES = [
        ("Parent / Tuteur", "Parent / Tuteur"),
        ("Enseignant", "Enseignant"),
        ("Apprenant", "Apprenant"),
        ("Administration", "Administration"),
    ]

    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="fils_discussion",
    )
    sujet = models.CharField(max_length=200)
    nom_interlocuteur = models.CharField(max_length=160)
    role_interlocuteur = models.CharField(max_length=120)
    categorie = models.CharField(max_length=32, choices=CATEGORIES)
    messages_non_lus = models.PositiveIntegerField(default=0)
    mis_a_jour_le = models.DateTimeField(auto_now=True)


class MessageDirect(models.Model):
    id = models.CharField(max_length=64, primary_key=True)
    fil = models.ForeignKey(
        FilDiscussionDirecte,
        on_delete=models.CASCADE,
        related_name="messages",
    )
    nom_expediteur = models.CharField(max_length=160)
    role_expediteur = models.CharField(max_length=120)
    contenu = models.TextField()
    envoye_le = models.DateTimeField(auto_now_add=True)


class NotificationSysteme(models.Model):
    SEVERITES = [
        ("info", "Info"),
        ("warning", "Avertissement"),
        ("danger", "Critique"),
        ("success", "Succès"),
    ]

    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="notifications",
    )
    titre = models.CharField(max_length=200)
    description = models.TextField()
    severite = models.CharField(max_length=16, choices=SEVERITES, default="info")
    cree_le = models.DateTimeField(auto_now_add=True)
    lue = models.BooleanField(default=False)
    route_cible = models.CharField(max_length=64, blank=True, default="")
