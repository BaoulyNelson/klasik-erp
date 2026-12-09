"""Modèles financiers : paiements immuables, dépenses et bulletins de paie."""
from django.db import models


class PaiementEnregistre(models.Model):
    MODES = [
        ("Espèces", "Espèces"),
        ("MonCash", "MonCash"),
        ("NatCash", "NatCash"),
        ("Mobile Money (Orange/Wave/M-Pesa)", "Mobile Money (Orange/Wave/M-Pesa)"),
        ("Carte bancaire (Stripe/Visa)", "Carte bancaire (Stripe/Visa)"),
        ("Virement bancaire (SEPA/SWIFT)", "Virement bancaire (SEPA/SWIFT)"),
        ("Chèque", "Chèque"),
    ]
    STATUTS = [("VALIDE", "Validé"), ("ANNULE", "Annulé")]

    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="paiements",
    )
    numero_recu = models.CharField(max_length=64)
    id_apprenant = models.ForeignKey(
        "scolarite.Apprenant",
        on_delete=models.PROTECT,
        related_name="paiements",
    )
    montant_htg = models.FloatField()
    mode_paiement = models.CharField(max_length=64, choices=MODES)
    code_reference = models.CharField(max_length=120, blank=True, default="")
    libelle_compte_bancaire = models.CharField(max_length=160, blank=True, default="")
    libelle = models.CharField(max_length=200)
    paye_le = models.DateTimeField(auto_now_add=True)
    encaisse_par = models.CharField(max_length=160)
    statut = models.CharField(max_length=16, choices=STATUTS, default="VALIDE")

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=models.Q(montant_htg__gt=0),
                name="paiement_montant_positif",
            ),
            models.UniqueConstraint(
                fields=["id_etablissement", "numero_recu"],
                name="unique_recu_par_etablissement",
            ),
        ]


class DepenseEnregistree(models.Model):
    CATEGORIES = [
        ("Fournitures", "Fournitures"),
        ("Énergie / Génératrice", "Énergie / Génératrice"),
        ("Maintenance", "Maintenance"),
        ("Loyer & Eau", "Loyer & Eau"),
        ("Équipement", "Équipement"),
        ("Autre", "Autre"),
    ]

    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="depenses",
    )
    categorie = models.CharField(max_length=48, choices=CATEGORIES)
    description = models.CharField(max_length=240)
    fournisseur = models.CharField(max_length=160)
    montant_htg = models.FloatField()
    payee_le = models.DateField()
    enregistree_par = models.CharField(max_length=160)

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=models.Q(montant_htg__gt=0),
                name="depense_montant_positif",
            )
        ]


class BulletinPaie(models.Model):
    STATUTS = [("PAYE", "Payé"), ("EN_ATTENTE", "En attente")]

    id = models.CharField(max_length=64, primary_key=True)
    id_etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="paies",
    )
    id_personnel = models.ForeignKey(
        "scolarite.PersonnelEnseignant",
        on_delete=models.PROTECT,
        related_name="bulletins_paie",
    )
    nom_personnel = models.CharField(max_length=160)
    libelle_role = models.CharField(max_length=120)
    libelle_mois = models.CharField(max_length=64)
    heures_travaillees = models.FloatField(default=0.0)
    salaire_base_htg = models.FloatField(default=0.0)
    primes_htg = models.FloatField(default=0.0)
    motif_primes = models.CharField(max_length=200, blank=True, default="")
    montant_brut_htg = models.FloatField(default=0.0)
    retenues_htg = models.FloatField(default=0.0)
    motif_retenues = models.CharField(max_length=200, blank=True, default="")
    montant_net_htg = models.FloatField(default=0.0)
    statut = models.CharField(max_length=16, choices=STATUTS, default="EN_ATTENTE")
    mode_paiement = models.CharField(max_length=64, blank=True, default="")
    observations = models.TextField(blank=True, default="")
    paye_le = models.DateField(null=True, blank=True)
    cree_le = models.DateTimeField(auto_now_add=True)
