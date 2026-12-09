"""Administration Django pour communication."""
from django.contrib import admin

from communication.models import (
    ArticleActualite,
    FilDiscussionDirecte,
    MessageCommunication,
    MessageDirect,
    NotificationSysteme,
)

admin.site.register(MessageCommunication)
admin.site.register(ArticleActualite)
admin.site.register(FilDiscussionDirecte)
admin.site.register(MessageDirect)
admin.site.register(NotificationSysteme)
