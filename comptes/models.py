"""Modèles Utilisateur personnalisé et AffiliationEtablissement (RBAC multi-tenant)."""
import time

from django.contrib.auth.base_user import AbstractBaseUser, BaseUserManager
from django.contrib.auth.models import PermissionsMixin
from django.db import models


class UtilisateurManager(BaseUserManager):
    def create_user(self, courriel: str, password: str | None = None, **extra_fields):
        if not courriel:
            raise ValueError("L'adresse courriel est obligatoire.")
        courriel_norm = self.normalize_email(courriel).strip().lower()
        user_id = extra_fields.pop("id", None) or f"usr-{int(time.time() * 1000)}"
        user = self.model(id=user_id, courriel=courriel_norm, **extra_fields)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_superuser(self, courriel: str, password: str | None = None, **extra_fields):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("est_super_admin_plateforme", True)
        extra_fields.setdefault("est_actif", True)
        extra_fields.setdefault("nom_complet", "Super Administrateur")
        extra_fields.setdefault("initiales_avatar", "SA")
        return self.create_user(courriel, password, **extra_fields)


class Utilisateur(AbstractBaseUser, PermissionsMixin):
    LANGUES = [
        ("Français", "Français"),
        ("Créole haïtien", "Créole haïtien"),
        ("English", "English"),
        ("Español", "Español"),
    ]

    id = models.CharField(max_length=64, primary_key=True)
    nom_complet = models.CharField(max_length=160)
    courriel = models.EmailField(unique=True)
    telephone = models.CharField(max_length=40, blank=True, default="")
    initiales_avatar = models.CharField(max_length=4, default="UT")
    url_avatar = models.TextField(blank=True, default="")
    biographie = models.TextField(blank=True, default="")
    poste = models.CharField(max_length=120, blank=True, default="")
    departement = models.CharField(max_length=120, blank=True, default="")
    ville = models.CharField(max_length=120, blank=True, default="")
    pays = models.CharField(max_length=120, blank=True, default="")
    url_linkedin = models.URLField(blank=True, default="")
    langue_preferee = models.CharField(max_length=32, choices=LANGUES, default="Français")
    preferences_notifications = models.JSONField(
        default=dict,
        blank=True,
    )
    est_super_admin_plateforme = models.BooleanField(default=False)
    est_actif = models.BooleanField(default=True)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    double_facteur_actif = models.BooleanField(default=False)
    doit_changer_mot_de_passe = models.BooleanField(default=False)
    mot_de_passe_mis_a_jour_le = models.DateTimeField(null=True, blank=True)
    tentatives_connexion_echouees = models.PositiveIntegerField(default=0)
    verrouille_jusqua = models.DateTimeField(null=True, blank=True)
    ids_apprenants_lies = models.JSONField(default=list, blank=True)
    cree_le = models.DateTimeField(auto_now_add=True)

    objects = UtilisateurManager()

    USERNAME_FIELD = "courriel"
    REQUIRED_FIELDS = ["nom_complet"]

    def save(self, *args, **kwargs):
        self.is_active = self.est_actif
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"{self.nom_complet} <{self.courriel}>"


class AffiliationEtablissement(models.Model):
    ROLES = [
        ("SUPER_ADMIN", "Super-administrateur Plateforme"),
        ("DIRECTEUR", "Directeur / Recteur / Doyen"),
        ("ADMIN_ETAB", "Administrateur de l’établissement"),
        ("SCOLARITE", "Agent d’inscription / Scolarité"),
        ("ECONOME", "Économe / Caissier / Comptable"),
        ("DIR_ETUDES", "Directeur des études / Préfet"),
        ("ENSEIGNANT", "Enseignant / Formateur / Chargé de cours"),
        ("RESP_STAGES", "Responsable des stages"),
        ("SERVICES_ANNEXES", "Bibliothécaire / Infirmier / Cantine"),
        ("PARENT", "Parent / Tuteur"),
        ("APPRENANT", "Apprenant / Élève / Étudiant"),
        ("AUDITEUR", "Auditeur / Lecture seule"),
    ]

    utilisateur = models.ForeignKey(
        Utilisateur,
        on_delete=models.CASCADE,
        related_name="affiliations",
    )
    etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="affiliations_utilisateurs",
    )
    id_role = models.CharField(max_length=32, choices=ROLES)
    fonction_locale = models.CharField(max_length=120, blank=True, default="")

    class Meta:
        unique_together = [("utilisateur", "etablissement")]

    def __str__(self) -> str:
        return f"{self.utilisateur.courriel} -> {self.etablissement_id} ({self.id_role})"


class InvitationUtilisateur(models.Model):
    STATUTS = [
        ("EN_ATTENTE", "En attente (48h)"),
        ("ACCEPTEE", "Acceptée"),
        ("EXPIREE", "Expirée"),
        ("REVOQUEE", "Révoquée"),
    ]
    ORIGINES = [
        ("INDIVIDUELLE", "Individuelle"),
        ("GROUPE_TEXTE", "En groupe (multi-lignes)"),
        ("GROUPE_EXCEL", "En groupe (Excel .xlsx)"),
    ]

    id = models.CharField(max_length=64, primary_key=True)
    jeton = models.CharField(max_length=128, unique=True, db_index=True)
    etablissement = models.ForeignKey(
        "etablissements.Etablissement",
        on_delete=models.CASCADE,
        related_name="invitations_utilisateurs",
    )
    nom_complet = models.CharField(max_length=160)
    courriel = models.EmailField()
    telephone = models.CharField(max_length=40, blank=True, default="")
    id_role = models.CharField(max_length=32, choices=AffiliationEtablissement.ROLES)
    fonction_locale = models.CharField(max_length=120, blank=True, default="")
    double_facteur_actif = models.BooleanField(default=False)
    statut = models.CharField(max_length=24, choices=STATUTS, default="EN_ATTENTE")
    origine = models.CharField(max_length=24, choices=ORIGINES, default="INDIVIDUELLE")
    cree_le = models.DateTimeField(auto_now_add=True)
    expire_le = models.DateTimeField()
    acceptee_le = models.DateTimeField(null=True, blank=True)
    revoquee_le = models.DateTimeField(null=True, blank=True)
    dernier_envoi_le = models.DateTimeField(null=True, blank=True)
    nombre_envois = models.PositiveIntegerField(default=1)
    invite_par = models.ForeignKey(
        Utilisateur,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="invitations_emises",
    )
    invite_par_nom = models.CharField(max_length=160, blank=True, default="")

    class Meta:
        ordering = ["-cree_le"]
        indexes = [
            models.Index(fields=["etablissement", "courriel"]),
            models.Index(fields=["statut", "expire_le"]),
        ]

    @property
    def statut_effectif(self) -> str:
        from django.utils import timezone

        if self.statut in ("ACCEPTEE", "REVOQUEE"):
            return self.statut
        if timezone.now() >= self.expire_le:
            return "EXPIREE"
        return self.statut

    def __str__(self) -> str:
        return f"Invitation {self.courriel} -> {self.etablissement_id} ({self.statut_effectif})"


class JetonReinitialisation(models.Model):
    """Jeton OTP temporaire (15 min) pour réinitialisation sécurisée de mot de passe."""

    utilisateur = models.ForeignKey(
        Utilisateur,
        on_delete=models.CASCADE,
        related_name="jetons_reinitialisation",
    )
    empreinte = models.CharField(max_length=64, db_index=True)
    tentatives_echouees = models.PositiveSmallIntegerField(default=0)
    cree_le = models.DateTimeField(auto_now_add=True)
    expire_le = models.DateTimeField()
    utilise_le = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-cree_le"]
        indexes = [
            models.Index(fields=["utilisateur", "utilise_le", "expire_le"]),
        ]

    def __str__(self) -> str:
        return f"OTP {self.utilisateur.courriel} (exp: {self.expire_le.isoformat()})"


