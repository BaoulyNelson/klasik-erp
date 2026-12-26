"""ViewSets services annexes avec permissions RBAC par domaine et cloisonnement apprenant."""
from django.db import transaction
from rest_framework.exceptions import ValidationError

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
    cloisonner_par_apprenant = True

    @transaction.atomic
    def perform_create(self, serializer):
        etab_id = self.obtenir_id_etablissement_courant()
        livre = LivreBibliotheque.objects.select_for_update().get(
            id=serializer.validated_data["id_livre"].id,
            id_etablissement_id=etab_id,
        )
        if livre.exemplaires_disponibles <= 0:
            raise ValidationError({"id_livre": "Aucun exemplaire disponible pour cet ouvrage."})
        serializer.save(id_etablissement_id=etab_id)
        livre.exemplaires_disponibles = max(0, livre.exemplaires_disponibles - 1)
        livre.save(update_fields=["exemplaires_disponibles"])

    @transaction.atomic
    def perform_update(self, serializer):
        instance: EmpruntBibliotheque = self.get_object()
        etait_retourne = bool(instance.retourne_le)
        emprunt = serializer.save()
        if not etait_retourne and emprunt.retourne_le:
            livre = LivreBibliotheque.objects.select_for_update().get(id=emprunt.id_livre_id)
            if emprunt.etat_retour != "Perdu":
                livre.exemplaires_disponibles = min(
                    livre.exemplaires_totaux,
                    livre.exemplaires_disponibles + 1,
                )
                livre.save(update_fields=["exemplaires_disponibles"])


class VisiteInfirmerieViewSet(TenantScopedViewSetMixin):
    queryset = VisiteInfirmerie.objects.all()
    serializer_class = VisiteInfirmerieSerializer
    permission_lecture = "services:voir"
    permission_ecriture = "services:gerer"
    cloisonner_par_apprenant = True


class IncidentDisciplineViewSet(TenantScopedViewSetMixin):
    queryset = IncidentDiscipline.objects.all()
    serializer_class = IncidentDisciplineSerializer
    permission_lecture = "services:voir"
    permission_ecriture = "services:gerer"
    cloisonner_par_apprenant = True


class AbonnementServiceViewSet(TenantScopedViewSetMixin):
    queryset = AbonnementService.objects.all()
    serializer_class = AbonnementServiceSerializer
    permission_lecture = "services:voir"
    permission_ecriture = "services:gerer"
    cloisonner_par_apprenant = True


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
    cloisonner_par_apprenant = True

    @transaction.atomic
    def perform_create(self, serializer):
        etab_id = self.obtenir_id_etablissement_courant()
        article = ArticleInventaire.objects.select_for_update().get(
            id=serializer.validated_data["id_article"].id,
            id_etablissement_id=etab_id,
        )
        qte = int(serializer.validated_data.get("quantite") or 1)
        if qte < 1 or article.quantite_disponible < qte:
            raise ValidationError({"quantite": "Quantité disponible insuffisante dans l'inventaire."})
        serializer.save(id_etablissement_id=etab_id)
        article.quantite_disponible = max(0, article.quantite_disponible - qte)
        article.save(update_fields=["quantite_disponible"])

    @transaction.atomic
    def perform_update(self, serializer):
        instance: PretMateriel = self.get_object()
        etait_retourne = bool(instance.retourne_le)
        pret = serializer.save()
        if not etait_retourne and pret.retourne_le:
            article = ArticleInventaire.objects.select_for_update().get(id=pret.id_article_id)
            if pret.etat_retour != "Perdu":
                article.quantite_disponible = min(
                    article.quantite,
                    article.quantite_disponible + int(pret.quantite or 1),
                )
                article.save(update_fields=["quantite_disponible"])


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

    def obtenir_permission_requise(self, request) -> str:
        if getattr(self, "action", None) == "create":
            return "rh:voir"
        return super().obtenir_permission_requise(request)

    def perform_create(self, serializer):
        etab_id = self.obtenir_id_etablissement_courant()
        serializer.save(id_etablissement_id=etab_id, statut="EN_ATTENTE", traite_par="")
