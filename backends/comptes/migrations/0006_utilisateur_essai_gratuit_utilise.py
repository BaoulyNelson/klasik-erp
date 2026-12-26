# Generated manually for single SaaS free trial per owner enforcement
from django.db import migrations, models
from django.db.models import Q
from django.utils import timezone


def marquer_essais_existants(apps, schema_editor):
    Utilisateur = apps.get_model("comptes", "Utilisateur")
    Etablissement = apps.get_model("etablissements", "Etablissement")
    ids_proprios = (
        Etablissement.objects.filter(proprietaire__isnull=False)
        .filter(Q(statut_abonnement_saas="ESSAI_14J") | Q(date_fin_essai_saas__isnull=False))
        .values_list("proprietaire_id", flat=True)
        .distinct()
    )
    maintenant = timezone.now()
    Utilisateur.objects.filter(id__in=list(ids_proprios)).update(
        essai_gratuit_utilise=True,
        date_essai_gratuit_utilise=maintenant,
    )


class Migration(migrations.Migration):

    dependencies = [
        ("comptes", "0005_utilisateur_nom_utilisateur"),
        ("etablissements", "0001_initial"),
    ]

    operations = [
        migrations.AddField(
            model_name="utilisateur",
            name="essai_gratuit_utilise",
            field=models.BooleanField(default=False),
        ),
        migrations.AddField(
            model_name="utilisateur",
            name="date_essai_gratuit_utilise",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.RunPython(marquer_essais_existants, migrations.RunPython.noop),
    ]
