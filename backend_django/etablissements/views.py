"""Vues API pour la gestion multi-tenant des établissements et la console plateforme."""
import time

from django.db import transaction
from rest_framework import status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from api.permissions import EstSuperAdminPlateforme, utilisateur_a_permission_etablissement
from api.validators import valider_courriel
from comptes.models import AffiliationEtablissement, Utilisateur
from etablissements.models import ConfigurationPlateforme, Etablissement
from etablissements.serializers import (
    ConfigurationPlateformeSerializer,
    EtablissementPlateformeSerializer,
    EtablissementSerializer,
)
from pedagogie.models import ElementPedagogique, EvenementCalendrierAcademique
from scolarite.models import UniteAcademique


@api_view(["GET", "PATCH"])
@permission_classes([AllowAny])
def configuration_plateforme_vue(request):
    config, _ = ConfigurationPlateforme.objects.get_or_create(pk=1)
    if request.method == "GET":
        return Response(ConfigurationPlateformeSerializer(config).data)

    if not request.user or not request.user.is_authenticated or not (
        request.user.est_super_admin_plateforme or request.user.is_superuser
    ):
        raise PermissionDenied("Seul le Super-admin Plateforme peut modifier la marque blanche.")

    serializer = ConfigurationPlateformeSerializer(config, data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data)


class EtablissementsAffiliesViewSet(viewsets.ModelViewSet):
    """Expose uniquement les établissements réellement affiliés à l'utilisateur connecté."""

    serializer_class = EtablissementSerializer
    permission_classes = [IsAuthenticated]
    http_method_names = ["get", "patch", "head", "options"]

    def get_queryset(self):
        return Etablissement.objects.filter(
            affiliations_utilisateurs__utilisateur=self.request.user
        ).distinct()

    def partial_update(self, request, *args, **kwargs):
        etab = self.get_object()
        if not utilisateur_a_permission_etablissement(request.user, etab.id, "parametres:gerer"):
            raise PermissionDenied("Permission parametres:gerer requise.")
        return super().partial_update(request, *args, **kwargs)


class PlateformeEtablissementsViewSet(viewsets.ModelViewSet):
    """Console de supervision SaaS strictement réservée au Super-admin Plateforme."""

    queryset = Etablissement.objects.all()
    serializer_class = EtablissementPlateformeSerializer
    permission_classes = [EstSuperAdminPlateforme]

    @action(detail=True, methods=["post"])
    def basculer_statut(self, request, pk=None):
        etab = self.get_object()
        etab.statut = "SUSPENDU" if etab.statut == "ACTIF" else "ACTIF"
        etab.save(update_fields=["statut", "modifie_le"])
        return Response(EtablissementPlateformeSerializer(etab).data)


@api_view(["POST"])
@permission_classes([AllowAny])
@transaction.atomic
def creer_etablissement_complet_vue(request):
    """
    Création atomique d'un nouvel établissement + unité/élément initiaux optionnels + compte fondateur.
    Respecte la séparation Superuser (compte distinct client vs rattachement explicite au compte courant).
    """
    config, _ = ConfigurationPlateforme.objects.get_or_create(pk=1)
    est_super = bool(
        request.user
        and request.user.is_authenticated
        and getattr(request.user, "est_super_admin_plateforme", False)
    )
    if not config.autoriser_creation_autonome and not est_super:
        raise PermissionDenied("La création autonome d'établissements est désactivée.")

    donnees_etab = request.data.get("etablissement") or {}
    donnees_fondateur = request.data.get("fondateur") or {}
    unites_initiales = request.data.get("unites") or []
    elements_initiaux = request.data.get("elements") or []
    rattacher_compte_courant = bool(request.data.get("rattacher_compte_courant", False))

    etab_id = str(donnees_etab.get("id") or f"etb-{int(time.time() * 1000)}")
    donnees_etab_norm = {**donnees_etab, "id": etab_id}

    serializer_etab = EtablissementSerializer(data=donnees_etab_norm)
    serializer_etab.is_valid(raise_exception=True)

    courriel_fondateur = str(donnees_fondateur.get("courriel") or donnees_etab.get("courriel") or "").strip()
    try:
        courriel_fondateur = valider_courriel(courriel_fondateur)
    except ValueError as exc:
        return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

    courriel_lower = courriel_fondateur.lower()
    utilisateur_connecte = request.user if request.user and request.user.is_authenticated else None

    rattache_courant = bool(
        utilisateur_connecte
        and (
            (not est_super and courriel_lower == utilisateur_connecte.courriel.lower())
            or (est_super and rattacher_compte_courant and courriel_lower == utilisateur_connecte.courriel.lower())
        )
    )

    if rattache_courant:
        proprietaire = utilisateur_connecte
    else:
        if Utilisateur.objects.filter(courriel__iexact=courriel_lower).exists():
            return Response(
                {"detail": "Ce courriel administrateur est déjà rattaché à un compte existant."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        mot_de_passe = str(donnees_fondateur.get("mot_de_passe") or "").strip()
        if len(mot_de_passe) < 8:
            return Response(
                {"detail": "Le mot de passe du compte administrateur doit contenir au moins 8 caractères."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        nom_fondateur = str(
            donnees_fondateur.get("nom_complet") or donnees_etab.get("nom_direction") or ""
        ).strip()
        if len(nom_fondateur) < 2:
            return Response(
                {"detail": "Le nom complet du responsable est requis (minimum 2 caractères)."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        initiales = "".join(part[0].upper() for part in nom_fondateur.split()[:2]) or "DR"
        proprietaire = Utilisateur.objects.create_user(
            courriel=courriel_fondateur,
            password=mot_de_passe,
            nom_complet=nom_fondateur,
            telephone=str(donnees_fondateur.get("telephone") or serializer_etab.validated_data["telephone"]),
            initiales_avatar=initiales,
        )

    etablissement = serializer_etab.save(proprietaire=proprietaire)

    AffiliationEtablissement.objects.create(
        utilisateur=proprietaire,
        etablissement=etablissement,
        id_role="DIRECTEUR",
        fonction_locale=etablissement.titre_direction,
    )

    unites_creees: dict[str, UniteAcademique] = {}
    for unite_data in unites_initiales:
        frais_sco = float(unite_data.get("frais_scolarite_htg", 0))
        frais_ins = float(unite_data.get("frais_inscription_htg", 0))
        capacite = int(unite_data.get("capacite", 35))
        if frais_sco < 0 or frais_ins < 0 or capacite < 1:
            return Response(
                {"detail": "Les frais doivent être positifs et la capacité >= 1."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        unite = UniteAcademique.objects.create(
            id=str(unite_data.get("id") or f"u-{int(time.time() * 1000)}"),
            id_etablissement=etablissement,
            code=str(unite_data.get("code") or "U-01"),
            nom=str(unite_data.get("nom") or "Unité initiale"),
            categorie=str(unite_data.get("categorie") or etablissement.type),
            niveau_ou_duree=str(unite_data.get("niveau_ou_duree") or "Annuel"),
            capacite=capacite,
            frais_scolarite_htg=frais_sco,
            frais_inscription_htg=frais_ins,
            repartition_facturation=str(unite_data.get("repartition_facturation") or "Par période"),
            responsable_nom=str(unite_data.get("responsable_nom") or proprietaire.nom_complet),
        )
        unites_creees[unite.id] = unite

    for elem_data in elements_initiaux:
        unite_ref = unites_creees.get(str(elem_data.get("id_unite") or ""))
        if not unite_ref:
            continue
        ElementPedagogique.objects.create(
            id=str(elem_data.get("id") or f"pi-{int(time.time() * 1000)}"),
            id_etablissement=etablissement,
            id_unite=unite_ref,
            code=str(elem_data.get("code") or "MOD-01"),
            nom=str(elem_data.get("nom") or "Module fondamental"),
            nature=str(elem_data.get("nature") or "MATIERE"),
            coefficient_ou_credits=float(elem_data.get("coefficient_ou_credits", 1)),
            volume_horaire_total=int(elem_data.get("volume_horaire_total", 30)),
            libelle_periode=str(elem_data.get("libelle_periode") or etablissement.libelle_periode_courante),
        )

    EvenementCalendrierAcademique.objects.create(
        id=f"cal-init-{etablissement.id}-1",
        id_etablissement=etablissement,
        type="PERIODE",
        titre=etablissement.libelle_periode_courante,
        date_debut="2026-09-14",
        concerne_unites="Tout l’établissement",
    )

    return Response(
        {
            "etablissement": EtablissementSerializer(etablissement).data,
            "id_proprietaire": proprietaire.id,
        },
        status=status.HTTP_201_CREATED,
    )
