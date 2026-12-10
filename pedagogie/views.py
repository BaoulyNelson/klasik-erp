"""ViewSets pédagogie avec permissions granulaires, protection des notes verrouillées et recalculs serveur."""
from django.db import transaction
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from api.mixins import TenantScopedViewSetMixin
from api.permissions import utilisateur_a_permission_etablissement
from etablissements.models import Etablissement
from pedagogie.models import (
    CreneauEmploiDuTemps,
    ElementPedagogique,
    EntreeCahierTextes,
    EvenementCalendrierAcademique,
    NoteEvaluation,
    PresenceEnregistree,
)
from pedagogie.serializers import (
    CreneauEmploiDuTempsSerializer,
    ElementPedagogiqueSerializer,
    EntreeCahierTextesSerializer,
    EvenementCalendrierSerializer,
    NoteEvaluationSerializer,
    PresenceEnregistreeSerializer,
)
from scolarite.models import Apprenant
from securite.services import enregistrer_audit


def _recalculer_moyenne_apprenant(apprenant: Apprenant, etab: Etablissement) -> None:
    notes = list(
        NoteEvaluation.objects.select_related("id_element").filter(
            id_etablissement=etab, id_apprenant=apprenant
        )
    )
    if not notes:
        apprenant.moyenne_generale = 0.0
        apprenant.save(update_fields=["moyenne_generale"])
        return
    echelle = float(etab.echelle_notation or 20)
    somme_ponderee = 0.0
    somme_coeffs = 0.0
    for n in notes:
        coeff = max(0.5, float(getattr(n.id_element, "coefficient_ou_credits", 1.0) or 1.0))
        note_max = float(n.note_maximale or echelle or 20.0)
        ramenee = (float(n.note) / note_max) * echelle
        somme_ponderee += ramenee * coeff
        somme_coeffs += coeff
    apprenant.moyenne_generale = round(somme_ponderee / somme_coeffs, 2) if somme_coeffs > 0 else 0.0
    apprenant.save(update_fields=["moyenne_generale"])


def _recalculer_assiduite_apprenant(apprenant: Apprenant, etab_id: str) -> None:
    presences = PresenceEnregistree.objects.filter(id_etablissement_id=etab_id, id_apprenant=apprenant)
    total = presences.count()
    if total == 0:
        apprenant.taux_assiduite = 100.0
    else:
        presents = presences.filter(statut__in=["PRESENT", "RETARD", "EXCUSE"]).count()
        apprenant.taux_assiduite = round((presents / total) * 100.0, 1)
    apprenant.save(update_fields=["taux_assiduite"])


class ElementPedagogiqueViewSet(TenantScopedViewSetMixin):
    queryset = ElementPedagogique.objects.all()
    serializer_class = ElementPedagogiqueSerializer
    permission_lecture = "pedagogie:voir"
    permission_ecriture = "parametres:gerer"


class NoteEvaluationViewSet(TenantScopedViewSetMixin):
    queryset = NoteEvaluation.objects.all()
    serializer_class = NoteEvaluationSerializer
    permission_lecture = "pedagogie:voir"
    permission_ecriture = "pedagogie:noter"
    cloisonner_par_apprenant = True

    def obtenir_permission_requise(self, request) -> str:
        if getattr(self, "action", None) == "verrouiller":
            return "pedagogie:verrouiller"
        return super().obtenir_permission_requise(request)

    @transaction.atomic
    def perform_create(self, serializer):
        etab_id = self.obtenir_id_etablissement_courant()
        note = serializer.save(id_etablissement_id=etab_id)
        _recalculer_moyenne_apprenant(note.id_apprenant, self._etablissement_courant)

    @transaction.atomic
    def perform_update(self, serializer):
        note = serializer.save()
        _recalculer_moyenne_apprenant(note.id_apprenant, self._etablissement_courant)

    @transaction.atomic
    def destroy(self, request, *args, **kwargs):
        note = self.get_object()
        if note.verrouillee:
            raise PermissionDenied("Cette note est verrouillée et ne peut plus être supprimée.")
        apprenant = note.id_apprenant
        note.delete()
        _recalculer_moyenne_apprenant(apprenant, self._etablissement_courant)
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["post"])
    def verrouiller(self, request, **kwargs):
        etab_id = self.obtenir_id_etablissement_courant()
        if not utilisateur_a_permission_etablissement(request.user, etab_id, "pedagogie:verrouiller"):
            raise PermissionDenied("Permission pedagogie:verrouiller requise.")
        note = self.get_object()
        note.verrouillee = True
        note.save(update_fields=["verrouillee"])
        enregistrer_audit(
            etablissement_id=etab_id,
            utilisateur=request.user,
            role="pedagogie:verrouiller",
            action=f"Verrouillage évaluation {note.id_element.code}",
            cible=note.id_apprenant.matricule,
            categorie="PEDAGOGIE",
        )
        return Response(NoteEvaluationSerializer(note).data)


class PresenceViewSet(TenantScopedViewSetMixin):
    queryset = PresenceEnregistree.objects.all()
    serializer_class = PresenceEnregistreeSerializer
    permission_lecture = "pedagogie:voir"
    permission_ecriture = "pedagogie:appel"
    cloisonner_par_apprenant = True

    @transaction.atomic
    def perform_create(self, serializer):
        etab_id = self.obtenir_id_etablissement_courant()
        presence = serializer.save(id_etablissement_id=etab_id)
        _recalculer_assiduite_apprenant(presence.id_apprenant, etab_id)

    @transaction.atomic
    def perform_update(self, serializer):
        etab_id = self.obtenir_id_etablissement_courant()
        presence = serializer.save()
        _recalculer_assiduite_apprenant(presence.id_apprenant, etab_id)

    @transaction.atomic
    def destroy(self, request, *args, **kwargs):
        etab_id = self.obtenir_id_etablissement_courant()
        presence = self.get_object()
        apprenant = presence.id_apprenant
        presence.delete()
        _recalculer_assiduite_apprenant(apprenant, etab_id)
        return Response(status=status.HTTP_204_NO_CONTENT)


class CreneauEmploiDuTempsViewSet(TenantScopedViewSetMixin):
    queryset = CreneauEmploiDuTemps.objects.all()
    serializer_class = CreneauEmploiDuTempsSerializer
    permission_lecture = "emplois_du_temps:voir"
    permission_ecriture = "emplois_du_temps:gerer"


class CahierTextesViewSet(TenantScopedViewSetMixin):
    queryset = EntreeCahierTextes.objects.all()
    serializer_class = EntreeCahierTextesSerializer
    permission_lecture = "pedagogie:voir"
    permission_ecriture = "pedagogie:noter"


class EvenementCalendrierViewSet(TenantScopedViewSetMixin):
    queryset = EvenementCalendrierAcademique.objects.all()
    serializer_class = EvenementCalendrierSerializer
    permission_lecture = "pedagogie:voir"
    permission_ecriture = "emplois_du_temps:gerer"
