"""Modèle DocumentOfficielEmis et journalisation de vérification publique QR."""
from django.db import models


class DocumentOfficielEmis(models.Model):
    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="documents_emis",
    )
    numero_document = models.CharField(max_length=80)
    id_apprenant = models.ForeignKey(
        "scolarite.Apprenant",
        on_delete=models.PROTECT,
        related_name="documents_emis",
    )
    type_document = models.CharField(max_length=120)
    emis_le = models.DateField()
    emis_par = models.CharField(max_length=160)
    empreinte_verification = models.CharField(max_length=120, unique=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["id_etablissement", "numero_document"],
                name="unique_doc_numero_par_etablissement",
            )
        ]


class JournalVerificationDocument(models.Model):
    """Journal technique de vérification publique d'authenticité (sans donnée personnelle)."""

    empreinte_saisie = models.CharField(max_length=120, db_index=True)
    document = models.ForeignKey(
        DocumentOfficielEmis,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="verifications_publiques",
    )
    valide = models.BooleanField(default=False)
    adresse_ip = models.GenericIPAddressField(null=True, blank=True)
    verifie_le = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-verifie_le"]
        indexes = [
            models.Index(fields=["empreinte_saisie", "verifie_le"]),
        ]
