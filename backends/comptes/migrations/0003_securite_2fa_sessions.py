# Migration générée manuellement pour 2FA TOTP, rôles plateforme, sessions et tentatives de connexion.

from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ("comptes", "0002_initial"),
    ]

    operations = [
        migrations.AddField(
            model_name="utilisateur",
            name="codes_secours_2fa_hashes",
            field=models.JSONField(blank=True, default=list),
        ),
        migrations.AddField(
            model_name="utilisateur",
            name="derniere_activite_le",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="utilisateur",
            name="double_facteur_configure_le",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="utilisateur",
            name="role_plateforme",
            field=models.CharField(
                blank=True,
                choices=[
                    ("", "Aucun (utilisateur tenant uniquement)"),
                    ("SUPER_ADMIN", "Super-Admin complet"),
                    ("SUPPORT", "Support client plateforme"),
                    ("FINANCE", "Finance & Facturation SaaS"),
                    ("TECHNIQUE", "Supervision technique & santé"),
                ],
                default="",
                max_length=24,
            ),
        ),
        migrations.AddField(
            model_name="utilisateur",
            name="secret_totp_2fa",
            field=models.CharField(blank=True, default="", max_length=64),
        ),
        migrations.CreateModel(
            name="TentativeConnexion",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("identifiant", models.CharField(db_index=True, max_length=160)),
                ("succes", models.BooleanField(default=False)),
                ("motif_echec", models.CharField(blank=True, default="", max_length=120)),
                ("adresse_ip", models.GenericIPAddressField(blank=True, null=True)),
                ("agent_utilisateur", models.CharField(blank=True, default="", max_length=255)),
                ("horodatage", models.DateTimeField(auto_now_add=True)),
                (
                    "utilisateur",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="tentatives_connexion",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
            options={
                "ordering": ["-horodatage"],
                "indexes": [
                    models.Index(fields=["succes", "horodatage"], name="comptes_ten_succes_horod_idx"),
                ],
            },
        ),
        migrations.CreateModel(
            name="SessionActiveUtilisateur",
            fields=[
                ("id", models.CharField(max_length=64, primary_key=True, serialize=False)),
                ("jti_refresh", models.CharField(blank=True, db_index=True, default="", max_length=128)),
                ("adresse_ip", models.GenericIPAddressField(blank=True, null=True)),
                ("agent_utilisateur", models.CharField(blank=True, default="", max_length=255)),
                ("methode_connexion", models.CharField(default="MOT_DE_PASSE", max_length=32)),
                ("cree_le", models.DateTimeField(auto_now_add=True)),
                ("derniere_activite_le", models.DateTimeField(auto_now=True)),
                ("revoquee", models.BooleanField(default=False)),
                ("revoquee_le", models.DateTimeField(blank=True, null=True)),
                (
                    "utilisateur",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="sessions_actives",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
            options={
                "ordering": ["-derniere_activite_le"],
                "indexes": [
                    models.Index(fields=["utilisateur", "revoquee"], name="comptes_ses_utilisa_rev_idx"),
                ],
            },
        ),
    ]
