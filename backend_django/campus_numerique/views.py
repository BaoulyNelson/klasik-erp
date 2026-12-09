"""ViewSets Campus Numérique / LMS avec séparation stricte élève vs enseignant sur les remises."""
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError

from api.mixins import TenantScopedViewSetMixin, resoudre_ids_apprenants_utilisateur
from api.permissions import utilisateur_a_permission_etablissement
from campus_numerique.models import DevoirLms, RemiseDevoirLms, RessourcePedagogiqueLms
from campus_numerique.serializers import (
    DevoirLmsSerializer,
    RemiseDevoirLmsSerializer,
    RessourceLmsSerializer,
)
from securite.services import enregistrer_audit


class RessourceLmsViewSet(TenantScopedViewSetMixin):
    queryset = RessourcePedagogiqueLms.objects.all()
    serializer_class = RessourceLmsSerializer
    permission_lecture = "campus_numerique:voir"
    permission_ecriture = "pedagogie:noter"


class DevoirLmsViewSet(TenantScopedViewSetMixin):
    queryset = DevoirLms.objects.all()
    serializer_class = DevoirLmsSerializer
    permission_lecture = "campus_numerique:voir"
    permission_ecriture = "pedagogie:noter"

    def get_queryset(self):
        qs = super().get_queryset()
        role = self.obtenir_role_actif(self.request)
        if role in {"APPRENANT", "PARENT"}:
            return qs.exclude(statut="BROUILLON")
        return qs


class RemiseDevoirLmsViewSet(TenantScopedViewSetMixin):
    queryset = RemiseDevoirLms.objects.all()
    serializer_class = RemiseDevoirLmsSerializer
    permission_lecture = "campus_numerique:voir"
    permission_ecriture = "campus_numerique:voir"
    cloisonner_par_apprenant = True

    def _verifier_droit_ecriture_remise(self, serializer, creation: bool) -> dict:
        etab_id = self.obtenir_id_etablissement_courant()
        peut_noter = utilisateur_a_permission_etablissement(
            self.request.user, etab_id, "pedagogie:noter"
        )
        if peut_noter:
            extras: dict = {}
            if "note_attribuee" in serializer.validated_data or serializer.validated_data.get("statut") == "EVALUE":
                extras["evalue_le"] = timezone.now()
                extras["evalue_par"] = getattr(self.request.user, "nom_complet", self.request.user.courriel)
            return extras

        role = self.obtenir_role_actif(self.request)
        if role == "PARENT":
            raise PermissionDenied("Un parent ne peut pas modifier ou noter une remise de devoir.")
        if role != "APPRENANT":
            raise PermissionDenied("Action réservée à l'apprenant concerné ou à l'enseignant.")

        champs_evaluation_interdits = {
            "note_attribuee",
            "points_par_critere",
            "commentaire_enseignant",
            "evalue_le",
            "evalue_par",
            "synchronise_bulletin",
        }
        if any(champ in self.request.data for champ in champs_evaluation_interdits):
            raise PermissionDenied("Un apprenant ne peut pas s'attribuer ou modifier une note d'évaluation.")

        ids_autorises = set(resoudre_ids_apprenants_utilisateur(self.request.user, etab_id))
        apprenant = serializer.validated_data.get("id_apprenant") or getattr(
            serializer.instance, "id_apprenant", None
        )
        if not apprenant or apprenant.id not in ids_autorises:
            raise PermissionDenied("Vous ne pouvez remettre que vos propres travaux.")

        devoir = serializer.validated_data.get("id_devoir") or getattr(serializer.instance, "id_devoir", None)
        if devoir and devoir.statut != "OUVERT":
            raise ValidationError({"id_devoir": "Ce devoir n'accepte plus de remises."})

        statut_soumis = serializer.validated_data.get("statut", "REMIS")
        if statut_soumis not in {"ASSIGNE", "REMIS", "RENDU_EN_RETARD"}:
            raise PermissionDenied("Statut non autorisé lors d'une remise étudiante.")

        statut_final = "REMIS"
        if statut_soumis == "ASSIGNE":
            statut_final = "ASSIGNE"
        elif devoir and timezone.localdate() > devoir.date_limite:
            statut_final = "RENDU_EN_RETARD"

        extras = {
            "statut": statut_final,
            "remis_le": timezone.now(),
        }
        if creation:
            extras["note_attribuee"] = None
            extras["points_par_critere"] = {}
            extras["commentaire_enseignant"] = ""
            extras["evalue_le"] = None
            extras["evalue_par"] = ""
            extras["synchronise_bulletin"] = False
        return extras

    def perform_create(self, serializer):
        etab_id = self.obtenir_id_etablissement_courant()
        extras = self._verifier_droit_ecriture_remise(serializer, creation=True)
        serializer.save(id_etablissement_id=etab_id, **extras)

    def perform_update(self, serializer):
        extras = self._verifier_droit_ecriture_remise(serializer, creation=False)
        remise = serializer.save(**extras)
        if "evalue_par" in extras:
            enregistrer_audit(
                etablissement_id=self.obtenir_id_etablissement_courant(),
                utilisateur=self.request.user,
                role="pedagogie:noter",
                action=f"Évaluation remise devoir ({remise.note_attribuee})",
                cible=remise.id_apprenant.matricule,
                categorie="PEDAGOGIE",
            )

    def destroy(self, request, *args, **kwargs):
        etab_id = self.obtenir_id_etablissement_courant()
        if not utilisateur_a_permission_etablissement(request.user, etab_id, "pedagogie:noter"):
            raise PermissionDenied("Seul un enseignant peut supprimer une remise.")
        return super().destroy(request, *args, **kwargs)
