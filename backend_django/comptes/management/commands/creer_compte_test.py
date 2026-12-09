"""Commande CLI pour provisionner rapidement un compte de test ou administrateur."""
import secrets

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from comptes.models import AffiliationEtablissement, Utilisateur
from etablissements.models import Etablissement


class Command(BaseCommand):
    help = "Crée (ou met à jour avec --force) un compte utilisateur de test avec mot de passe temporaire."

    def add_arguments(self, parser):
        parser.add_argument("--courriel", required=True, help="Adresse courriel du compte.")
        parser.add_argument("--nom", default="Compte Test Klasik", help="Nom complet affiché.")
        parser.add_argument(
            "--role",
            default="DIRECTEUR",
            choices=[code for code, _ in AffiliationEtablissement.ROLES],
            help="Rôle RBAC dans l'établissement.",
        )
        parser.add_argument(
            "--etablissement",
            default="",
            help="Identifiant (id) ou code de l'établissement auquel rattacher l'utilisateur.",
        )
        parser.add_argument(
            "--super-admin",
            action="store_true",
            help="Crée un compte Super-Administrateur plateforme.",
        )
        parser.add_argument(
            "--fonction",
            default="",
            help="Libellé de fonction locale (optionnel).",
        )
        parser.add_argument(
            "--password",
            default="",
            help="Mot de passe initial (sinon généré aléatoirement avec changement requis).",
        )
        parser.add_argument(
            "--force",
            action="store_true",
            help="Met à jour le mot de passe et l'affiliation si l'utilisateur existe déjà.",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        courriel = str(options["courriel"]).strip().lower()
        nom = str(options["nom"]).strip() or "Compte Test"
        role = str(options["role"]).strip()
        etab_ref = str(options["etablissement"]).strip()
        est_super_admin = bool(options["super_admin"])
        fonction = str(options["fonction"]).strip()
        mot_de_passe_fourni = str(options["password"]).strip()
        force = bool(options["force"])

        if not est_super_admin and not etab_ref:
            raise CommandError(
                "Indiquez --etablissement <ID_OU_CODE> ou utilisez --super-admin."
            )

        etab = None
        if etab_ref:
            etab = (
                Etablissement.objects.filter(id=etab_ref).first()
                or Etablissement.objects.filter(code__iexact=etab_ref).first()
            )
            if not etab:
                raise CommandError(f"Établissement introuvable : {etab_ref}")

        mot_de_passe_temporaire = mot_de_passe_fourni or secrets.token_urlsafe(18)
        doit_changer = not bool(mot_de_passe_fourni)

        existant = Utilisateur.objects.filter(courriel__iexact=courriel).first()
        if existant and not force:
            raise CommandError(
                f"Un compte existe déjà pour {courriel}. Utilisez --force pour le réinitialiser."
            )

        initiales = "".join(p[0].upper() for p in nom.split()[:2]) or "UT"
        maintenant = timezone.now()

        if existant:
            utilisateur = existant
            utilisateur.nom_complet = nom
            utilisateur.initiales_avatar = initiales
            utilisateur.est_actif = True
            utilisateur.est_super_admin_plateforme = est_super_admin
            utilisateur.is_staff = est_super_admin or utilisateur.is_staff
            utilisateur.is_superuser = est_super_admin or utilisateur.is_superuser
            utilisateur.doit_changer_mot_de_passe = doit_changer
            utilisateur.mot_de_passe_mis_a_jour_le = maintenant
            utilisateur.tentatives_connexion_echouees = 0
            utilisateur.verrouille_jusqua = None
            utilisateur.set_password(mot_de_passe_temporaire)
            utilisateur.save()
        else:
            utilisateur = Utilisateur.objects.create_user(
                courriel=courriel,
                password=mot_de_passe_temporaire,
                nom_complet=nom,
                initiales_avatar=initiales,
                est_super_admin_plateforme=est_super_admin,
                is_staff=est_super_admin,
                is_superuser=est_super_admin,
                est_actif=True,
                doit_changer_mot_de_passe=doit_changer,
                mot_de_passe_mis_a_jour_le=maintenant,
            )

        if etab is not None:
            role_effectif = "SUPER_ADMIN" if est_super_admin else role
            AffiliationEtablissement.objects.update_or_create(
                utilisateur=utilisateur,
                etablissement=etab,
                defaults={
                    "id_role": role_effectif,
                    "fonction_locale": fonction or role_effectif,
                },
            )

        self.stdout.write(
            self.style.SUCCESS(
                f"Compte prêt : {utilisateur.courriel} "
                f"({'SUPER_ADMIN' if est_super_admin else role}"
                f"{f' @ {etab.id}' if etab else ''})"
            )
        )
        self.stdout.write(
            f"Mot de passe {'temporaire (changement requis à la connexion)' if doit_changer else 'défini'} : "
            f"{mot_de_passe_temporaire}"
        )
