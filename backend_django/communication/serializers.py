"""Sérialiseurs communication."""
from rest_framework import serializers

from communication.models import (
    ArticleActualite,
    FilDiscussionDirecte,
    MessageCommunication,
    MessageDirect,
    NotificationSysteme,
)


class MessageCommunicationSerializer(serializers.ModelSerializer):
    class Meta:
        model = MessageCommunication
        fields = "__all__"
        read_only_fields = ["id_etablissement", "envoye_le"]


class ArticleActualiteSerializer(serializers.ModelSerializer):
    class Meta:
        model = ArticleActualite
        fields = "__all__"
        read_only_fields = ["id_etablissement"]


class MessageDirectSerializer(serializers.ModelSerializer):
    class Meta:
        model = MessageDirect
        fields = ["id", "nom_expediteur", "role_expediteur", "contenu", "envoye_le"]
        read_only_fields = ["envoye_le"]


class FilDiscussionDirecteSerializer(serializers.ModelSerializer):
    messages = MessageDirectSerializer(many=True, read_only=True)

    class Meta:
        model = FilDiscussionDirecte
        fields = [
            "id",
            "id_etablissement",
            "sujet",
            "nom_interlocuteur",
            "role_interlocuteur",
            "categorie",
            "messages_non_lus",
            "mis_a_jour_le",
            "messages",
        ]
        read_only_fields = ["id_etablissement", "mis_a_jour_le"]


class NotificationSystemeSerializer(serializers.ModelSerializer):
    class Meta:
        model = NotificationSysteme
        fields = "__all__"
        read_only_fields = ["id_etablissement", "cree_le"]
