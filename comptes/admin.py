"""Enregistrement Django Admin pour comptes et affiliations."""
from django.contrib import admin
from django.utils.html import format_html

from comptes.models import AffiliationEtablissement, InvitationUtilisateur, JetonReinitialisation, Utilisateur


@admin.register(Utilisateur)
class UtilisateurAdmin(admin.ModelAdmin):
    list_display = (
        "apercu_avatar",
        "nom_complet",
        "courriel",
        "est_super_admin_plateforme",
        "est_actif",
        "double_facteur_actif",
        "cree_le",
    )
    list_filter = ("est_super_admin_plateforme", "est_actif", "double_facteur_actif")
    search_fields = ("nom_complet", "courriel", "telephone")
    ordering = ("-cree_le",)

    @admin.display(description="Photo")
    def apercu_avatar(self, obj: Utilisateur) -> str:
        url = (obj.url_avatar or "").strip()
        if url.startswith(("http://", "https://", "data:image/", "/")):
            return format_html(
                '<img src="{}" alt="{}" referrerpolicy="no-referrer" '
                'style="width:28px;height:28px;border-radius:8px;object-fit:cover;vertical-align:middle;" />',
                url,
                obj.nom_complet,
            )
        return format_html(
            '<span style="display:inline-flex;align-items:center;justify-content:center;'
            'width:28px;height:28px;border-radius:8px;background:#0f172a;color:#fff;'
            'font-size:11px;font-weight:700;">{}</span>',
            obj.initiales_avatar or "UT",
        )


admin.site.register(AffiliationEtablissement)
admin.site.register(InvitationUtilisateur)
admin.site.register(JetonReinitialisation)
