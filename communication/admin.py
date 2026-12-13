"""Administration Django pour communication — isolation stricte des données métier."""
from django.contrib import admin

from api.admin_securite import AdminModeleTenantIsole
from communication.models import (
    ArticleActualite,
    FilDiscussionDirecte,
    MessageCommunication,
    MessageDirect,
    NotificationSysteme,
)

admin.site.register(MessageCommunication, AdminModeleTenantIsole)
admin.site.register(ArticleActualite, AdminModeleTenantIsole)
admin.site.register(FilDiscussionDirecte, AdminModeleTenantIsole)
admin.site.register(MessageDirect, AdminModeleTenantIsole)
admin.site.register(NotificationSysteme, AdminModeleTenantIsole)
