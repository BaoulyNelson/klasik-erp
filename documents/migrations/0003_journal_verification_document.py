# Migration générée manuellement pour JournalVerificationDocument.

from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ("documents", "0002_initial"),
    ]

    operations = [
        migrations.CreateModel(
            name="JournalVerificationDocument",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("empreinte_saisie", models.CharField(db_index=True, max_length=120)),
                ("valide", models.BooleanField(default=False)),
                ("adresse_ip", models.GenericIPAddressField(blank=True, null=True)),
                ("verifie_le", models.DateTimeField(auto_now_add=True)),
                (
                    "document",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="verifications_publiques",
                        to="documents.documentofficielemis",
                    ),
                ),
            ],
            options={
                "ordering": ["-verifie_le"],
                "indexes": [
                    models.Index(fields=["empreinte_saisie", "verifie_le"], name="documents_j_emprein_verif_idx"),
                ],
            },
        ),
    ]
