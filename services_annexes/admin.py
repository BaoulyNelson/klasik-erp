"""Administration Django pour services_annexes."""
from django.contrib import admin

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

admin.site.register(LivreBibliotheque)
admin.site.register(EmpruntBibliotheque)
admin.site.register(VisiteInfirmerie)
admin.site.register(IncidentDiscipline)
admin.site.register(AbonnementService)
admin.site.register(ArticleInventaire)
admin.site.register(PretMateriel)
admin.site.register(FicheAncienEtudiant)
admin.site.register(DemandeConge)
