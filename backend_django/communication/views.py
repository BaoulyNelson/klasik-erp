"""ViewSets communication avec permissions RBAC par module."""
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


class ArticleActualiteViewSet(TenantScopedViewSetMixin):
    queryset = ArticleActualite.objects.all()
    serializer_class = ArticleActualiteSerializer
    permission_lecture = "actualites:voir"
    permission_ecriture = "actualites:gerer"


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
        msg = MessageDirect.objects.create(
            id=f"msg-{int(time.time() * 1000)}",
            fil=fil,
            nom_expediteur=request.user.nom_complet,
            role_expediteur=str(request.data.get("role_expediteur") or "Utilisateur"),
            contenu=contenu,
        )
        return Response(MessageDirectSerializer(msg).data, status=status.HTTP_201_CREATED)


class NotificationSystemeViewSet(TenantScopedViewSetMixin):
    queryset = NotificationSysteme.objects.all()
    serializer_class = NotificationSystemeSerializer
    permission_lecture = "tableau_de_bord:voir"
    permission_ecriture = "tableau_de_bord:voir"
