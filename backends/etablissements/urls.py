"""Routes URL pour établissements et console plateforme (gouvernance, facturation, support, santé)."""
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from etablissements.views import (
    EtablissementsAffiliesViewSet,
    PlateformeAnnoncesViewSet,
    PlateformeAuditViewSet,
    PlateformeCodesPromoViewSet,
    PlateformeEtablissementsViewSet,
    PlateformeFacturesSaasViewSet,
    PlateformeModelesConfigViewSet,
    PlateformeOrganisationsViewSet,
    PlateformePaiementsSaasViewSet,
    PlateformeSauvegardesViewSet,
    PlateformeSessionsSupportViewSet,
    PlateformeTicketsSupportViewSet,
    PlateformeTutellesViewSet,
    PlateformeTypesEtabViewSet,
    PlateformeUtilisateursViewSet,
    catalogue_configuration_publique_vue,
    configuration_plateforme_vue,
    creer_etablissement_complet_vue,
    enregistrer_don_plateforme_vue,
    enregistrer_evenement_funnel_vue,
    funnel_creation_statistiques_vue,
    historique_dons_plateforme_vue,
    metriques_plateforme_vue,
    mes_dons_plateforme_vue,
    sante_plateforme_vue,
    statut_passerelles_dons_vue,
    valider_code_promo_vue,
    webhook_stripe_paiement_vue,
)

router_etablissements = DefaultRouter()
router_etablissements.register(r"etablissements", EtablissementsAffiliesViewSet, basename="etablissements")

router_plateforme = DefaultRouter()
router_plateforme.register(
    r"plateforme/etablissements",
    PlateformeEtablissementsViewSet,
    basename="plateforme-etablissements",
)
router_plateforme.register(
    r"plateforme/utilisateurs",
    PlateformeUtilisateursViewSet,
    basename="plateforme-utilisateurs",
)
router_plateforme.register(
    r"plateforme/paiements-saas",
    PlateformePaiementsSaasViewSet,
    basename="plateforme-paiements-saas",
)
router_plateforme.register(
    r"plateforme/factures-saas",
    PlateformeFacturesSaasViewSet,
    basename="plateforme-factures-saas",
)
router_plateforme.register(
    r"plateforme/codes-promo",
    PlateformeCodesPromoViewSet,
    basename="plateforme-codes-promo",
)
router_plateforme.register(
    r"plateforme/organisations",
    PlateformeOrganisationsViewSet,
    basename="plateforme-organisations",
)
router_plateforme.register(
    r"plateforme/types-etablissements",
    PlateformeTypesEtabViewSet,
    basename="plateforme-types-etablissements",
)
router_plateforme.register(
    r"plateforme/autorites-tutelle",
    PlateformeTutellesViewSet,
    basename="plateforme-autorites-tutelle",
)
router_plateforme.register(
    r"plateforme/modeles-configuration",
    PlateformeModelesConfigViewSet,
    basename="plateforme-modeles-configuration",
)
router_plateforme.register(
    r"plateforme/sessions-support",
    PlateformeSessionsSupportViewSet,
    basename="plateforme-sessions-support",
)
router_plateforme.register(
    r"plateforme/tickets",
    PlateformeTicketsSupportViewSet,
    basename="plateforme-tickets",
)
router_plateforme.register(
    r"plateforme/annonces",
    PlateformeAnnoncesViewSet,
    basename="plateforme-annonces",
)
router_plateforme.register(
    r"plateforme/audit",
    PlateformeAuditViewSet,
    basename="plateforme-audit",
)
router_plateforme.register(
    r"plateforme/sauvegardes",
    PlateformeSauvegardesViewSet,
    basename="plateforme-sauvegardes",
)

urlpatterns = [
    path("dons/", enregistrer_don_plateforme_vue, name="dons-enregistrer"),
    path("dons/mes-dons/", mes_dons_plateforme_vue, name="dons-mes-dons"),
    path("plateforme/config/", configuration_plateforme_vue, name="plateforme-config"),
    path("plateforme/catalogue-configuration/", catalogue_configuration_publique_vue, name="plateforme-catalogue"),
    path("plateforme/valider-code-promo/", valider_code_promo_vue, name="plateforme-valider-promo"),
    path("plateforme/metriques/", metriques_plateforme_vue, name="plateforme-metriques"),
    path("plateforme/sante/", sante_plateforme_vue, name="plateforme-sante"),
    path("plateforme/dons/statut/", statut_passerelles_dons_vue, name="plateforme-dons-statut"),
    path(
        "plateforme/dons/historique/",
        historique_dons_plateforme_vue,
        name="plateforme-dons-historique",
    ),
    path("plateforme/webhooks/stripe/", webhook_stripe_paiement_vue, name="plateforme-webhook-stripe"),
    path("plateforme/funnel-evenement/", enregistrer_evenement_funnel_vue, name="plateforme-funnel-evt"),
    path("plateforme/funnel/", funnel_creation_statistiques_vue, name="plateforme-funnel-stats"),
    path("etablissements/creer-complet/", creer_etablissement_complet_vue, name="etablissements-creer-complet"),
    path("", include(router_etablissements.urls)),
    path("", include(router_plateforme.urls)),
]
