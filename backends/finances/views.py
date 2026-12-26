"""ViewSets finances : paiements immuables atomiques, annulation contrôlée, dépenses et paie."""
import secrets
import time

from django.db import transaction
from django.db.models import Sum
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from api.mixins import TenantScopedViewSetMixin, resoudre_ids_apprenants_utilisateur
from api.permissions import utilisateur_a_permission_etablissement
from communication.models import NotificationSysteme
from communication.serializers import NotificationSystemeSerializer
from finances.models import BulletinPaie, DepenseEnregistree, PaiementEnregistre
from finances.serializers import (
    BulletinPaieSerializer,
    DepenseEnregistreeSerializer,
    PaiementEnregistreSerializer,
)
from scolarite.models import Apprenant
from securite.services import enregistrer_audit


def _recalculer_situation_financiere_apprenant(apprenant: Apprenant) -> None:
    total_valide = (
        PaiementEnregistre.objects.filter(id_apprenant=apprenant, statut="VALIDE").aggregate(
            total=Sum("montant_htg")
        )["total"]
        or 0.0
    )
    apprenant.total_paye_htg = round(float(total_valide), 2)
    if apprenant.total_du_htg <= 0 or apprenant.total_paye_htg >= apprenant.total_du_htg:
        apprenant.statut_paiement = "A_JOUR"
    elif apprenant.total_paye_htg > 0:
        apprenant.statut_paiement = "PARTIEL"
    else:
        apprenant.statut_paiement = "EN_RETARD"
    apprenant.save(update_fields=["total_paye_htg", "statut_paiement"])


class PaiementViewSet(TenantScopedViewSetMixin):
    queryset = PaiementEnregistre.objects.all()
    serializer_class = PaiementEnregistreSerializer
    permission_lecture = "finances:voir"
    permission_ecriture = "finances:encaisser"
    # Les paiements encaissés sont comptablement immuables
    http_method_names = ["get", "post", "head", "options"]

    def obtenir_permission_requise(self, request) -> str:
        if getattr(self, "action", None) == "declarer_portail":
            role = self.obtenir_role_actif(request)
            if role in {"APPRENANT", "PARENT"}:
                return f"portail:{role.lower()}"
            return "finances:voir"
        return super().obtenir_permission_requise(request)

    @transaction.atomic
    def perform_create(self, serializer):
        etab = self._etablissement_courant
        apprenant = Apprenant.objects.select_for_update().get(
            id=serializer.validated_data["id_apprenant"].id,
            id_etablissement=etab,
        )
        montant = float(serializer.validated_data["montant_htg"])
        solde_restant = round(max(0.0, float(apprenant.total_du_htg) - float(apprenant.total_paye_htg)), 2)
        if apprenant.total_du_htg > 0 and montant > solde_restant + 0.01:
            raise ValidationError(
                {
                    "montant_htg": f"Montant ({montant}) supérieur au solde restant dû ({solde_restant})."
                }
            )

        numero_recu = f"REC-{etab.code}-{int(time.time() * 1000) % 1000000:06d}-{secrets.token_hex(2).upper()}"
        paiement = serializer.save(
            id_etablissement=etab,
            numero_recu=numero_recu,
            encaisse_par=getattr(self.request.user, "nom_complet", self.request.user.courriel),
            statut="VALIDE",
        )
        _recalculer_situation_financiere_apprenant(apprenant)
        enregistrer_audit(
            etablissement_id=etab.id,
            utilisateur=self.request.user,
            role="finances:encaisser",
            action=f"Encaissement {numero_recu} ({paiement.montant_htg})",
            cible=apprenant.matricule,
            categorie="FINANCE",
        )

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def annuler(self, request, **kwargs):
        etab_id = self.obtenir_id_etablissement_courant()
        if not utilisateur_a_permission_etablissement(request.user, etab_id, "finances:gerer"):
            raise PermissionDenied("Permission finances:gerer requise pour annuler un reçu.")
        paiement: PaiementEnregistre = self.get_object()
        if paiement.statut == "ANNULE":
            raise ValidationError({"detail": "Ce reçu est déjà annulé."})

        motif = str(request.data.get("motif") or "").strip()
        apprenant = Apprenant.objects.select_for_update().get(id=paiement.id_apprenant_id)
        paiement.statut = "ANNULE"
        update_fields = ["statut"]
        if motif and "[ANNULÉ" not in (paiement.libelle or ""):
            paiement.libelle = f"{paiement.libelle} [ANNULÉ : {motif[:120]}]"
            update_fields.append("libelle")
        paiement.save(update_fields=update_fields)
        _recalculer_situation_financiere_apprenant(apprenant)
        enregistrer_audit(
            etablissement_id=etab_id,
            utilisateur=request.user,
            role="finances:gerer",
            action=f"Annulation reçu {paiement.numero_recu}" + (f" · {motif[:80]}" if motif else ""),
            cible=apprenant.matricule,
            categorie="FINANCE",
        )
        return Response(PaiementEnregistreSerializer(paiement).data)

    @action(detail=False, methods=["post"], url_path="declarer-portail")
    @transaction.atomic
    def declarer_portail(self, request, **kwargs):
        etab = self._etablissement_courant
        id_apprenant = str(request.data.get("id_apprenant") or "").strip()
        code_reference = str(request.data.get("code_reference") or "").strip()
        mode_paiement = str(request.data.get("mode_paiement") or "Virement").strip()
        try:
            montant = float(request.data.get("montant_htg") or 0)
        except (TypeError, ValueError):
            montant = 0.0

        if montant <= 0 or not code_reference:
            raise ValidationError(
                {"detail": "Indiquez un montant positif et une référence de transaction valide."}
            )

        apprenant = Apprenant.objects.filter(id=id_apprenant, id_etablissement=etab).first()
        if not apprenant:
            raise ValidationError({"id_apprenant": "Apprenant introuvable dans cet établissement."})

        role = self.obtenir_role_actif(request)
        if role in {"APPRENANT", "PARENT"}:
            ids_autorises = set(resoudre_ids_apprenants_utilisateur(request.user, etab.id))
            if apprenant.id not in ids_autorises:
                raise PermissionDenied("Vous ne pouvez déclarer un paiement que pour un dossier rattaché.")
        elif not utilisateur_a_permission_etablissement(request.user, etab.id, "finances:voir"):
            raise PermissionDenied("Permission insuffisante pour déclarer un paiement.")

        notif = NotificationSysteme.objects.create(
            id=f"notif-{int(time.time() * 1000)}-{secrets.token_hex(2)}",
            id_etablissement=etab,
            titre=f"Référence paiement portail : {apprenant.matricule}",
            description=(
                f"{montant:.2f} {etab.devise_defaut} · {mode_paiement} · "
                f"Réf. {code_reference} (à rapprocher par l’Économat)"
            ),
            severite="info",
            route_cible="finances",
        )
        enregistrer_audit(
            etablissement_id=etab.id,
            utilisateur=request.user,
            role=role or "PORTAIL",
            action=f"Déclaration portail en attente ({montant:.2f} {etab.devise_defaut})",
            cible=f"{apprenant.matricule} · Réf {code_reference}",
            categorie="FINANCE",
        )
        return Response({"notification": NotificationSystemeSerializer(notif).data}, status=status.HTTP_201_CREATED)


class DepenseViewSet(TenantScopedViewSetMixin):
    queryset = DepenseEnregistree.objects.all()
    serializer_class = DepenseEnregistreeSerializer
    permission_lecture = "finances:voir"
    permission_ecriture = "finances:gerer"


class BulletinPaieViewSet(TenantScopedViewSetMixin):
    queryset = BulletinPaie.objects.all()
    serializer_class = BulletinPaieSerializer
    permission_lecture = "rh:voir"
    permission_ecriture = "rh:gerer"
