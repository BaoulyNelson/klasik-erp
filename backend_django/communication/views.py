"""ViewSets communication avec permissions RBAC, contrôle expéditeur et notifications sécurisées."""
import secrets
import time

from rest_framework import status
from rest_framework.decorators import action
from rest_framework.response import Response

from api.mixins import TenantScopedViewSetMixin
from communication.models import (
    ArticleActualite,
    FilDiscussionDirecte,
    MessageCommunication,
    MessageDirect,
    NotificationSysteme,
)
from communication.serializers import (
    ArticleActualiteSerializer,
    FilDiscussionDirecteSerializer,
    MessageCommunicationSerializer,
    MessageDirectSerializer,
    NotificationSystemeSerializer,
)


class MessageCommunicationViewSet(TenantScopedViewSetMixin):
    queryset = MessageCommunication.objects.all()
    serializer_class = MessageCommunicationSerializer
    permission_lecture = "communication:voir"
    permission_ecriture = "communication:envoyer"

    def perform_create(self, serializer):
        etab_id = self.obtenir_id_etablissement_courant()
        serializer.save(
            id_etablissement_id=etab_id,
            envoye_par=getattr(self.request.user, "nom_complet", self.request.user.courriel),
        )


class ArticleActualiteViewSet(TenantScopedViewSetMixin):
    queryset = ArticleActualite.objects.all()
    serializer_class = ArticleActualiteSerializer
    permission_lecture = "actualites:voir"
    permission_ecriture = "actualites:gerer"

    def perform_create(self, serializer):
        etab_id = self.obtenir_id_etablissement_courant()
        serializer.save(
            id_etablissement_id=etab_id,
            nom_auteur=getattr(self.request.user, "nom_complet", self.request.user.courriel),
        )


class FilDiscussionViewSet(TenantScopedViewSetMixin):
    queryset = FilDiscussionDirecte.objects.prefetch_related("messages").all()
    serializer_class = FilDiscussionDirecteSerializer
    permission_lecture = "messagerie:utiliser"
    permission_ecriture = "messagerie:utiliser"

    @action(detail=True, methods=["post"])
    def repondre(self, request, **kwargs):
        fil = self.get_object()
        contenu = str(request.data.get("contenu") or "").strip()
        if not contenu:
            return Response({"detail": "Message vide."}, status=status.HTTP_400_BAD_REQUEST)
        role_reel = self.obtenir_role_actif(request) or "Utilisateur"
        msg = MessageDirect.objects.create(
            id=f"msg-{int(time.time() * 1000)}-{secrets.token_hex(2)}",
            fil=fil,
            nom_expediteur=getattr(request.user, "nom_complet", request.user.courriel),
            role_expediteur=role_reel,
            contenu=contenu,
        )
        fil.messages_non_lus = 0
        fil.save(update_fields=["messages_non_lus", "mis_a_jour_le"])
        return Response(MessageDirectSerializer(msg).data, status=status.HTTP_201_CREATED)


class NotificationSystemeViewSet(TenantScopedViewSetMixin):
    queryset = NotificationSysteme.objects.all().order_by("-cree_le")
    serializer_class = NotificationSystemeSerializer
    permission_lecture = "tableau_de_bord:voir"
    permission_ecriture = "parametres:gerer"
    http_method_names = ["get", "post", "patch", "head", "options"]

    def obtenir_permission_requise(self, request) -> str:
        if getattr(self, "action", None) in {"marquer_lue", "marquer_toutes_lues"}:
            return self.permission_lecture
        return super().obtenir_permission_requise(request)

    @action(detail=True, methods=["post"], url_path="marquer-lue")
    def marquer_lue(self, request, **kwargs):
        notif = self.get_object()
        notif.lue = True
        notif.save(update_fields=["lue"])
        return Response(NotificationSystemeSerializer(notif).data)

    @action(detail=False, methods=["post"], url_path="marquer-toutes-lues")
    def marquer_toutes_lues(self, request, **kwargs):
        etab_id = self.obtenir_id_etablissement_courant()
        NotificationSysteme.objects.filter(id_etablissement_id=etab_id, lue=False).update(lue=True)
        return Response({"ok": True})
