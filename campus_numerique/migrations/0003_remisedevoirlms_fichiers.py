# Migration générée manuellement pour les pièces jointes et métadonnées de remise LMS.

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("campus_numerique", "0002_initial"),
    ]

    operations = [
        migrations.AddField(
            model_name="remisedevoirlms",
            name="id_fichier_local",
            field=models.CharField(blank=True, default="", max_length=120),
        ),
        migrations.AddField(
            model_name="remisedevoirlms",
            name="nom_fichier",
            field=models.CharField(blank=True, default="", max_length=200),
        ),
        migrations.AddField(
            model_name="remisedevoirlms",
            name="pieces_remises",
            field=models.JSONField(blank=True, default=list),
        ),
        migrations.AddField(
            model_name="remisedevoirlms",
            name="taille_octets",
            field=models.PositiveBigIntegerField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="remisedevoirlms",
            name="type_mime",
            field=models.CharField(blank=True, default="", max_length=120),
        ),
    ]
