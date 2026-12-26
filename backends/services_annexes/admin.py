"""Administration Django pour services_annexes — isolation stricte des données métier."""
from django.contrib import admin

from api.admin_securite import AdminModeleTenantIsole
from services_annexes.models import (
    AbonnementService,
    ArticleInventaire,
    DemandeConge,
    EmpruntBibliotheque,
    FicheAncienEtudiant,
    IncidentDiscipline,
    LivreBibliotheque,
    PretMateriel,
    VisiteInfirmerie,
)

admin.site.register(LivreBibliotheque, AdminModeleTenantIsole)
admin.site.register(EmpruntBibliotheque, AdminModeleTenantIsole)
admin.site.register(VisiteInfirmerie, AdminModeleTenantIsole)
admin.site.register(IncidentDiscipline, AdminModeleTenantIsole)
admin.site.register(AbonnementService, AdminModeleTenantIsole)
admin.site.register(ArticleInventaire, AdminModeleTenantIsole)
admin.site.register(PretMateriel, AdminModeleTenantIsole)
admin.site.register(FicheAncienEtudiant, AdminModeleTenantIsole)
admin.site.register(DemandeConge, AdminModeleTenantIsole)
