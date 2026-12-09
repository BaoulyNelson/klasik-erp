"""Modèles sécurité, audit, RGPD, fichiers multi-tenant et journaux d'importation."""
import uuid

from django.db import models


class EntreeJournalAudit(models.Model):
    CATEGORIES = [
        ("AUTH", "Authentification"),
        ("ADMISSION", "Admission"),
        ("FINANCE", "Finance"),
        ("PEDAGOGIE", "Pédagogie"),
        ("RBAC", "RBAC"),
        ("CONFIG", "Configuration"),
        ("DOCUMENT", "Document"),
    ]

    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="journaux_audit",
    )
    nom_acteur = models.CharField(max_length=160)
    role_acteur = models.CharField(max_length=80)
    action = models.CharField(max_length=240)
    cible = models.CharField(max_length=200)
    categorie = models.CharField(max_length=24, choices=CATEGORIES)
    horodatage = models.DateTimeField(auto_now_add=True)


class ConsentementRgpd(models.Model):
    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="consentements_rgpd",
    )
    id_apprenant = models.ForeignKey("scolarite.Apprenant", on_delete=models.CASCADE)
    droit_image = models.BooleanField(default=False)
    traitement_donnees = models.BooleanField(default=True)
    accord_parental = models.BooleanField(default=False)
    consentement_sms_whatsapp = models.BooleanField(default=False)
    mis_a_jour_le = models.DateTimeField(auto_now=True)
    mis_a_jour_par = models.CharField(max_length=160)


class DemandeRgpd(models.Model):
    TYPES = [
        ("EXPORT_DONNEES", "Export de données"),
        ("RECTIFICATION", "Rectification"),
        ("EFFACEMENT", "Effacement"),
    ]
    STATUTS = [("EN_ATTENTE", "En attente"), ("TRAITEE", "Traitée")]

    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="demandes_rgpd",
    )
    id_apprenant = models.ForeignKey("scolarite.Apprenant", on_delete=models.CASCADE)
    type_demande = models.CharField(max_length=24, choices=TYPES)
    statut = models.CharField(max_length=16, choices=STATUTS, default="EN_ATTENTE")
    demandee_le = models.DateField()
    traitee_le = models.DateField(null=True, blank=True)
    observations = models.TextField(blank=True, default="")


class LotImportation(models.Model):
    CIBLES = [
        ("APPRENANTS", "Apprenants"),
        ("NOTES", "Notes"),
        ("PAIEMENTS", "Paiements"),
        ("UNITES", "Unités"),
    ]

    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="lots_importations",
    )
    cible = models.CharField(max_length=24, choices=CIBLES)
    nom_fichier = models.CharField(max_length=200)
    lignes_importees = models.PositiveIntegerField(default=0)
    importe_le = models.DateTimeField(auto_now_add=True)
    importe_par = models.CharField(max_length=160)


class FichierTeleverse(models.Model):
    """Fichier binaire stocké côté serveur avec isolation multi-tenant stricte."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    id_etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="fichiers_televerses",
    )
    proprietaire = models.ForeignKey(
        "comptes.Utilisateur",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="fichiers_televerses",
    )
    fichier = models.FileField(upload_to="tenants/%Y/%m/")
    nom_fichier = models.CharField(max_length=255)
    type_mime = models.CharField(max_length=128, default="application/octet-stream")
    taille_octets = models.PositiveBigIntegerField(default=0)
    cree_le = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-cree_le"]
        indexes = [
            models.Index(fields=["id_etablissement", "cree_le"]),
        ]

    def __str__(self) -> str:
        return f"{self.nom_fichier} ({self.id_etablissement_id})"
