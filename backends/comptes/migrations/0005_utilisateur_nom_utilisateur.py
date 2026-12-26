# Generated manually for Klasik ERP nom_utilisateur auto-generation & uniqueness
import re
import unicodedata

from django.db import migrations, models

LONGUEUR_MAX_NOM_UTILISATEUR = 64
LONGUEUR_BASE_NOM_UTILISATEUR = 56
REGEX_CARACTERES_INTERDITS = re.compile(r"[^a-z0-9._-]+")


def _normaliser_base(source: str | None) -> str:
    brut = (source or "").strip()
    if "@" in brut:
        brut = brut.split("@", 1)[0]
    sans_accents = unicodedata.normalize("NFKD", brut).encode("ascii", "ignore").decode("ascii")
    nettoye = REGEX_CARACTERES_INTERDITS.sub("", sans_accents.lower()).strip("._-")
    if len(nettoye) < 3:
        nettoye = f"{nettoye}utilisateur" if nettoye else "utilisateur"
    return nettoye[:LONGUEUR_BASE_NOM_UTILISATEUR]


def peupler_noms_utilisateurs(apps, schema_editor):
    Utilisateur = apps.get_model("comptes", "Utilisateur")
    utilises = set()
    for user in Utilisateur.objects.all().order_by("cree_le", "id"):
        existant = (user.nom_utilisateur or "").strip().lower()
        source = existant if existant and "@" not in existant else user.courriel
        base = _normaliser_base(source)
        candidat = base
        suffixe = 1
        while candidat in utilises:
            suffixe_str = str(suffixe)
            candidat = f"{base[: LONGUEUR_MAX_NOM_UTILISATEUR - len(suffixe_str)]}{suffixe_str}"
            suffixe += 1
        utilises.add(candidat)
        if user.nom_utilisateur != candidat:
            user.nom_utilisateur = candidat
            user.save(update_fields=["nom_utilisateur"])


class Migration(migrations.Migration):

    dependencies = [
        ("comptes", "0004_rename_comptes_ses_utilisa_rev_idx_comptes_ses_utilisa_250e4e_idx_and_more"),
    ]

    operations = [
        migrations.AddField(
            model_name="utilisateur",
            name="nom_utilisateur",
            field=models.CharField(blank=True, db_index=True, default="", max_length=64),
        ),
        migrations.RunPython(peupler_noms_utilisateurs, migrations.RunPython.noop),
        migrations.AlterField(
            model_name="utilisateur",
            name="nom_utilisateur",
            field=models.CharField(db_index=True, max_length=64, unique=True),
        ),
    ]
