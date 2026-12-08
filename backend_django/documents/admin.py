"""Administration Django pour documents."""
from django.contrib import admin

from documents.models import DocumentOfficielEmis

admin.site.register(DocumentOfficielEmis)
