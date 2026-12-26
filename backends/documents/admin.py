"""Administration Django pour documents — isolation stricte des documents apprenants."""
from django.contrib import admin

from api.admin_securite import AdminModeleTenantIsole
from documents.models import DocumentOfficielEmis, JournalVerificationDocument

admin.site.register(DocumentOfficielEmis, AdminModeleTenantIsole)
admin.site.register(JournalVerificationDocument, AdminModeleTenantIsole)
