from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("etablissements", "0005_donplateforme"),
    ]

    operations = [
        migrations.AddField(
            model_name="paiementsaas",
            name="idempotency_key",
            field=models.CharField(blank=True, max_length=128, null=True, unique=True),
        ),
        migrations.AddField(
            model_name="paiementsaas",
            name="checkout_url",
            field=models.TextField(blank=True, default=""),
        ),
    ]
