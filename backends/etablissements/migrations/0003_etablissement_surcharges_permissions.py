# Migration générée manuellement pour persister les surcharges RBAC par établissement.

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("etablissements", "0002_gouvernance_saas_facturation_types"),
    ]

    operations = [
        migrations.AddField(
            model_name="etablissement",
            name="surcharges_permissions",
            field=models.JSONField(blank=True, default=dict),
        ),
    ]
