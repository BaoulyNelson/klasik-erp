"""ViewSets services annexes avec permissions RBAC par domaine."""
from api.mixins import TenantScopedViewSetMixin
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
from services_annexes.serializers import (
    AbonnementServiceSerializer,
    ArticleInventaireSerializer,
    DemandeCongeSerializer,
    EmpruntBibliothequeSerializer,
    FicheAncienEtudiantSerializer,
    IncidentDisciplineSerializer,
    LivreBibliothequeSerializer,
    PretMaterielSerializer,
    VisiteInfirmerieSerializer,
)


class LivreBibliothequeViewSet(TenantScopedViewSetMixin):
    queryset = LivreBibliotheque.objects.all()
    serializer_class = LivreBibliothequeSerializer
    permission_lecture = "bibliotheque_materiels:voir"
    permission_ecriture = "bibliotheque_materiels:gerer"


class EmpruntBibliothequeViewSet(TenantScopedViewSetMixin):
    queryset = EmpruntBibliotheque.objects.all()
    serializer_class = EmpruntBibliothequeSerializer
    permission_lecture = "bibliotheque_materiels:voir"
    permission_ecriture = "bibliotheque_materiels:gerer"


class VisiteInfirmerieViewSet(TenantScopedViewSetMixin):
    queryset = VisiteInfirmerie.objects.all()
    serializer_class = VisiteInfirmerieSerializer
    permission_lecture = "services:voir"
    permission_ecriture = "services:gerer"


class IncidentDisciplineViewSet(TenantScopedViewSetMixin):
    queryset = IncidentDiscipline.objects.all()
    serializer_class = IncidentDisciplineSerializer
    permission_lecture = "services:voir"
    permission_ecriture = "services:gerer"


class AbonnementServiceViewSet(TenantScopedViewSetMixin):
    queryset = AbonnementService.objects.all()
    serializer_class = AbonnementServiceSerializer
    permission_lecture = "services:voir"
    permission_ecriture = "services:gerer"


class ArticleInventaireViewSet(TenantScopedViewSetMixin):
    queryset = ArticleInventaire.objects.all()
    serializer_class = ArticleInventaireSerializer
    permission_lecture = "bibliotheque_materiels:voir"
    permission_ecriture = "bibliotheque_materiels:gerer"


class PretMaterielViewSet(TenantScopedViewSetMixin):
    queryset = PretMateriel.objects.all()
    serializer_class = PretMaterielSerializer
    permission_lecture = "bibliotheque_materiels:voir"
    permission_ecriture = "bibliotheque_materiels:gerer"


class FicheAncienEtudiantViewSet(TenantScopedViewSetMixin):
    queryset = FicheAncienEtudiant.objects.all()
    serializer_class = FicheAncienEtudiantSerializer
    permission_lecture = "services:voir"
    permission_ecriture = "services:gerer"


class DemandeCongeViewSet(TenantScopedViewSetMixin):
    queryset = DemandeConge.objects.all()
    serializer_class = DemandeCongeSerializer
    permission_lecture = "rh:voir"
    permission_ecriture = "rh:gerer"
