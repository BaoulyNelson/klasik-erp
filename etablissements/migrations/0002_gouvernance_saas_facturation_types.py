# Migration générée manuellement pour la gouvernance SaaS, la facturation, les types extensibles et le support exceptionnel.

from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion
import etablissements.models


class Migration(migrations.Migration):

    dependencies = [
        ("etablissements", "0001_initial"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="OrganisationReseau",
            fields=[
                ("id", models.CharField(max_length=64, primary_key=True, serialize=False)),
                ("nom", models.CharField(max_length=180)),
                ("code", models.CharField(max_length=24, unique=True)),
                ("code_pays", models.CharField(default="INTL", max_length=8)),
                ("courriel_contact", models.EmailField(blank=True, default="", max_length=254)),
                ("telephone_contact", models.CharField(blank=True, default="", max_length=40)),
                ("est_actif", models.BooleanField(default=True)),
                ("cree_le", models.DateTimeField(auto_now_add=True)),
            ],
            options={"ordering": ["nom"]},
        ),
        migrations.CreateModel(
            name="TypeEtablissementConfig",
            fields=[
                ("id", models.CharField(max_length=64, primary_key=True, serialize=False)),
                ("code", models.CharField(max_length=40, unique=True)),
                ("libelle", models.CharField(max_length=160)),
                (
                    "categorie_systeme",
                    models.CharField(
                        choices=[
                            ("PRO", "Formation professionnelle"),
                            ("SCOLAIRE", "Scolaire"),
                            ("UNIVERSITE", "Enseignement supérieur"),
                        ],
                        default="SCOLAIRE",
                        max_length=20,
                    ),
                ),
                ("description", models.TextField(blank=True, default="")),
                ("icone", models.CharField(default="Building2", max_length=40)),
                ("couleur", models.CharField(default="blue", max_length=24)),
                ("ordre", models.PositiveSmallIntegerField(default=10)),
                ("est_actif", models.BooleanField(default=True)),
                ("est_systeme", models.BooleanField(default=False)),
                ("champs_metier_requis", models.JSONField(blank=True, default=list)),
            ],
            options={"ordering": ["ordre", "libelle"]},
        ),
        migrations.CreateModel(
            name="AutoriteTutelleConfig",
            fields=[
                ("id", models.CharField(max_length=64, primary_key=True, serialize=False)),
                ("code_pays", models.CharField(default="*", max_length=8)),
                ("nom", models.CharField(max_length=180)),
                ("sigle", models.CharField(blank=True, default="", max_length=40)),
                ("site_web", models.URLField(blank=True, default="")),
                ("est_actif", models.BooleanField(default=True)),
                ("cree_le", models.DateTimeField(auto_now_add=True)),
            ],
            options={"ordering": ["code_pays", "nom"]},
        ),
        migrations.CreateModel(
            name="ModeleConfigurationType",
            fields=[
                ("id", models.CharField(max_length=64, primary_key=True, serialize=False)),
                ("type_code", models.CharField(db_index=True, max_length=40)),
                ("code_pays", models.CharField(default="*", max_length=8)),
                ("version", models.PositiveIntegerField(default=1)),
                ("nom", models.CharField(max_length=160)),
                ("echelle_notation_defaut", models.IntegerField(default=20)),
                ("note_passage_defaut", models.FloatField(default=10.0)),
                ("modules_defaut", models.JSONField(blank=True, default=dict)),
                ("modele_calendrier", models.JSONField(blank=True, default=dict)),
                ("est_actif", models.BooleanField(default=True)),
                ("modifie_le", models.DateTimeField(auto_now=True)),
            ],
            options={"ordering": ["type_code", "-version"]},
        ),
        migrations.CreateModel(
            name="CodePromoSaas",
            fields=[
                ("id", models.CharField(max_length=64, primary_key=True, serialize=False)),
                ("code", models.CharField(max_length=40, unique=True)),
                ("description", models.CharField(blank=True, default="", max_length=200)),
                (
                    "type_reduction",
                    models.CharField(
                        choices=[("POURCENTAGE", "Pourcentage (%)"), ("MONTANT_USD", "Montant fixe (USD)")],
                        default="POURCENTAGE",
                        max_length=16,
                    ),
                ),
                ("valeur", models.FloatField(default=0.0)),
                ("offres_applicables", models.JSONField(blank=True, default=list)),
                ("utilisations_max", models.PositiveIntegerField(blank=True, null=True)),
                ("utilisations_actuelles", models.PositiveIntegerField(default=0)),
                ("expire_le", models.DateField(blank=True, null=True)),
                ("est_actif", models.BooleanField(default=True)),
                ("cree_le", models.DateTimeField(auto_now_add=True)),
            ],
            options={"ordering": ["-cree_le"]},
        ),
        migrations.CreateModel(
            name="AnnonceGlobalePlateforme",
            fields=[
                ("id", models.CharField(max_length=64, primary_key=True, serialize=False)),
                ("titre", models.CharField(max_length=180)),
                ("contenu", models.TextField()),
                (
                    "niveau",
                    models.CharField(
                        choices=[("INFO", "Information"), ("ALERTE", "Alerte"), ("MAINTENANCE", "Maintenance")],
                        default="INFO",
                        max_length=16,
                    ),
                ),
                ("cible_pays", models.CharField(default="*", max_length=16)),
                ("cible_offre", models.CharField(default="*", max_length=32)),
                ("est_active", models.BooleanField(default=True)),
                ("date_debut", models.DateTimeField(auto_now_add=True)),
                ("date_fin", models.DateTimeField(blank=True, null=True)),
                ("cree_le", models.DateTimeField(auto_now_add=True)),
            ],
            options={"ordering": ["-cree_le"]},
        ),
        migrations.CreateModel(
            name="EvenementFunnelCreation",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("id_session_navigateur", models.CharField(db_index=True, max_length=80)),
                ("etape", models.PositiveSmallIntegerField(default=1)),
                (
                    "action",
                    models.CharField(
                        choices=[
                            ("ENTREE", "Entrée étape"),
                            ("VALIDATION", "Étape validée"),
                            ("ABANDON", "Abandon"),
                            ("TERMINEE", "Déploiement terminé"),
                        ],
                        default="ENTREE",
                        max_length=16,
                    ),
                ),
                ("type_etablissement", models.CharField(blank=True, default="", max_length=40)),
                ("code_pays", models.CharField(blank=True, default="", max_length=8)),
                ("offre_saas", models.CharField(blank=True, default="", max_length=24)),
                ("horodatage", models.DateTimeField(auto_now_add=True)),
            ],
            options={"ordering": ["-horodatage"]},
        ),
        migrations.AddField(
            model_name="configurationplateforme",
            name="drapeaux_fonctionnalites",
            field=models.JSONField(default=etablissements.models.drapeaux_fonctionnalites_defaut),
        ),
        migrations.AddField(
            model_name="configurationplateforme",
            name="modeles_messages",
            field=models.JSONField(default=etablissements.models.modeles_messages_defaut),
        ),
        migrations.AddField(
            model_name="configurationplateforme",
            name="parametres_systeme",
            field=models.JSONField(default=etablissements.models.parametres_systeme_defaut),
        ),
        migrations.AlterField(
            model_name="etablissement",
            name="type",
            field=models.CharField(max_length=40),
        ),
        migrations.AddField(
            model_name="etablissement",
            name="anomalies_detectees",
            field=models.JSONField(blank=True, default=list),
        ),
        migrations.AddField(
            model_name="etablissement",
            name="date_expiration_abonnement",
            field=models.DateField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="etablissement",
            name="derniere_activite_le",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="etablissement",
            name="est_supprime",
            field=models.BooleanField(db_index=True, default=False),
        ),
        migrations.AddField(
            model_name="etablissement",
            name="id_organisation",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name="etablissements",
                to="etablissements.organisationreseau",
            ),
        ),
        migrations.AddField(
            model_name="etablissement",
            name="modele_configuration_version",
            field=models.PositiveIntegerField(default=1),
        ),
        migrations.AddField(
            model_name="etablissement",
            name="motif_statut",
            field=models.TextField(blank=True, default=""),
        ),
        migrations.AddField(
            model_name="etablissement",
            name="purge_prevue_le",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="etablissement",
            name="quota_apprenants_personnalise",
            field=models.PositiveIntegerField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="etablissement",
            name="supprime_le",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.CreateModel(
            name="PaiementSaas",
            fields=[
                ("id", models.CharField(max_length=64, primary_key=True, serialize=False)),
                ("offre_saas", models.CharField(max_length=24)),
                ("moyen_paiement_saas", models.CharField(max_length=32)),
                ("reference_paiement", models.CharField(db_index=True, max_length=120)),
                ("devise", models.CharField(default="USD", max_length=8)),
                ("taux_change_usd", models.FloatField(default=1.0)),
                ("montant_usd_brut", models.FloatField(default=0.0)),
                ("reduction_usd", models.FloatField(default=0.0)),
                ("montant_usd_net", models.FloatField(default=0.0)),
                ("montant_devise_paiement", models.FloatField(default=0.0)),
                ("code_promo", models.CharField(blank=True, default="", max_length=40)),
                (
                    "statut",
                    models.CharField(
                        choices=[
                            ("EN_ATTENTE", "En attente de validation"),
                            ("VALIDE", "Validé"),
                            ("REFUSE", "Refusé"),
                            ("REMBOURSE", "Remboursé"),
                        ],
                        default="EN_ATTENTE",
                        max_length=16,
                    ),
                ),
                ("motif_decision", models.TextField(blank=True, default="")),
                ("reference_doublon_detectee", models.BooleanField(default=False)),
                ("cree_le", models.DateTimeField(auto_now_add=True)),
                ("traite_le", models.DateTimeField(blank=True, null=True)),
                (
                    "cree_par",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="paiements_saas_soumis",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
                (
                    "id_etablissement",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="paiements_saas",
                        to="etablissements.etablissement",
                    ),
                ),
                (
                    "valide_par",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="paiements_saas_valides",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
            options={
                "ordering": ["-cree_le"],
                "indexes": [models.Index(fields=["statut", "cree_le"], name="etab_paiement_statut_idx")],
            },
        ),
        migrations.CreateModel(
            name="FactureSaas",
            fields=[
                ("id", models.CharField(max_length=64, primary_key=True, serialize=False)),
                ("numero_facture", models.CharField(max_length=48, unique=True)),
                ("offre_saas", models.CharField(max_length=24)),
                ("periode_debut", models.DateField()),
                ("periode_fin", models.DateField()),
                ("montant_usd", models.FloatField(default=0.0)),
                ("devise", models.CharField(default="USD", max_length=8)),
                ("montant_devise", models.FloatField(default=0.0)),
                (
                    "statut",
                    models.CharField(
                        choices=[
                            ("PAYEE", "Payée"),
                            ("EN_ATTENTE", "En attente"),
                            ("REMBOURSEE", "Remboursée"),
                            ("ANNULEE", "Annulée"),
                        ],
                        default="PAYEE",
                        max_length=16,
                    ),
                ),
                ("cree_le", models.DateTimeField(auto_now_add=True)),
                (
                    "id_etablissement",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="factures_saas",
                        to="etablissements.etablissement",
                    ),
                ),
                (
                    "id_paiement",
                    models.OneToOneField(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="facture",
                        to="etablissements.paiementsaas",
                    ),
                ),
            ],
            options={"ordering": ["-cree_le"]},
        ),
        migrations.CreateModel(
            name="JournalAuditPlateforme",
            fields=[
                ("id", models.CharField(max_length=64, primary_key=True, serialize=False)),
                ("acteur_courriel", models.CharField(max_length=160)),
                ("role_plateforme", models.CharField(default="SUPER_ADMIN", max_length=32)),
                ("action", models.CharField(max_length=200)),
                ("cible_type", models.CharField(max_length=64)),
                ("cible_id", models.CharField(max_length=80)),
                ("motif", models.TextField(blank=True, default="")),
                ("details", models.JSONField(blank=True, default=dict)),
                ("adresse_ip", models.GenericIPAddressField(blank=True, null=True)),
                ("horodatage", models.DateTimeField(auto_now_add=True)),
                (
                    "acteur",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="audits_plateforme",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
            options={
                "ordering": ["-horodatage"],
                "indexes": [models.Index(fields=["cible_type", "horodatage"], name="etab_audit_cible_idx")],
            },
        ),
        migrations.CreateModel(
            name="SessionSupportExceptionnel",
            fields=[
                ("id", models.CharField(max_length=64, primary_key=True, serialize=False)),
                ("motif", models.TextField()),
                (
                    "statut",
                    models.CharField(
                        choices=[
                            ("EN_ATTENTE", "En attente d'accord établissement"),
                            ("ACTIVE", "Active (lecture seule)"),
                            ("EXPIREE", "Expirée"),
                            ("REVOQUEE", "Révoquée"),
                        ],
                        default="EN_ATTENTE",
                        max_length=16,
                    ),
                ),
                ("duree_minutes", models.PositiveIntegerField(default=60)),
                ("cree_le", models.DateTimeField(auto_now_add=True)),
                ("approuvee_le", models.DateTimeField(blank=True, null=True)),
                ("expire_le", models.DateTimeField(blank=True, null=True)),
                ("revoquee_le", models.DateTimeField(blank=True, null=True)),
                (
                    "admin_support",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="demandes_support_emises",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
                (
                    "approuve_par",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="sessions_support_approuvees",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
                (
                    "id_etablissement",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="sessions_support",
                        to="etablissements.etablissement",
                    ),
                ),
            ],
            options={
                "ordering": ["-cree_le"],
                "indexes": [
                    models.Index(
                        fields=["admin_support", "id_etablissement", "statut"],
                        name="etab_support_admin_etab_idx",
                    )
                ],
            },
        ),
        migrations.CreateModel(
            name="TicketSupportPlateforme",
            fields=[
                ("id", models.CharField(max_length=64, primary_key=True, serialize=False)),
                ("sujet", models.CharField(max_length=180)),
                (
                    "categorie",
                    models.CharField(
                        choices=[
                            ("FACTURATION", "Facturation SaaS"),
                            ("TECHNIQUE", "Incident technique"),
                            ("CONFIGURATION", "Configuration / Modules"),
                            ("ACCES", "Accès & Sécurité"),
                        ],
                        default="TECHNIQUE",
                        max_length=24,
                    ),
                ),
                (
                    "priorite",
                    models.CharField(
                        choices=[
                            ("BASSE", "Basse"),
                            ("NORMALE", "Normale"),
                            ("HAUTE", "Haute"),
                            ("CRITIQUE", "Critique"),
                        ],
                        default="NORMALE",
                        max_length=16,
                    ),
                ),
                (
                    "statut",
                    models.CharField(
                        choices=[
                            ("OUVERT", "Ouvert"),
                            ("EN_COURS", "En cours"),
                            ("RESOLU", "Résolu"),
                            ("FERME", "Fermé"),
                        ],
                        default="OUVERT",
                        max_length=16,
                    ),
                ),
                ("message_initial", models.TextField()),
                ("reponse_plateforme", models.TextField(blank=True, default="")),
                ("cree_le", models.DateTimeField(auto_now_add=True)),
                ("mis_a_jour_le", models.DateTimeField(auto_now=True)),
                (
                    "assigne_a",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="tickets_support_assignes",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
                (
                    "cree_par",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="tickets_support_crees",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
                (
                    "id_etablissement",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="tickets_support",
                        to="etablissements.etablissement",
                    ),
                ),
            ],
            options={"ordering": ["-cree_le"]},
        ),
        migrations.CreateModel(
            name="SauvegardeTenantLog",
            fields=[
                ("id", models.CharField(max_length=64, primary_key=True, serialize=False)),
                (
                    "type_operation",
                    models.CharField(
                        choices=[
                            ("EXPORT_JSON", "Export sauvegarde structurée (JSON)"),
                            ("EXPORT_METADONNEES", "Export métadonnées établissement"),
                            ("PURGE_RGPD", "Purge définitive post-rétention"),
                        ],
                        default="EXPORT_JSON",
                        max_length=24,
                    ),
                ),
                (
                    "statut",
                    models.CharField(
                        choices=[("TERMINEE", "Terminée"), ("ECHOUEE", "Échouée")],
                        default="TERMINEE",
                        max_length=16,
                    ),
                ),
                ("taille_octets", models.PositiveBigIntegerField(default=0)),
                ("note", models.CharField(blank=True, default="", max_length=240)),
                ("cree_le", models.DateTimeField(auto_now_add=True)),
                (
                    "declenche_par",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="sauvegardes_declenchees",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
                (
                    "id_etablissement",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="sauvegardes_logs",
                        to="etablissements.etablissement",
                    ),
                ),
            ],
            options={"ordering": ["-cree_le"]},
        ),
    ]
