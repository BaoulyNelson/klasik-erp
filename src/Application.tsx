import React, { Component, ErrorInfo, ReactNode, useEffect, useRef, useState } from 'react';
import { Ban, Clock, CreditCard, Eye, Loader2, ShieldAlert } from 'lucide-react';
import { PageAccueil } from './composants/accueil/PageAccueil';
import { Bouton } from './composants/interface/Bouton';
import { Carte } from './composants/interface/Carte';
import { ConteneurNotificationsToast } from './composants/interface/ConteneurNotificationsToast';
import { Modale } from './composants/interface/Modale';
import { ModaleConfirmationAction } from './composants/interface/ModaleConfirmationAction';
import { BarreLaterale } from './composants/mise_en_page/BarreLaterale';
import { BarreSuperieure } from './composants/mise_en_page/BarreSuperieure';
import { EcranActivationInvitation } from './composants/mise_en_page/EcranActivationInvitation';
import { EcranConnexion } from './composants/mise_en_page/EcranConnexion';
import { ModaleChangementMotDePasseForce } from './composants/mise_en_page/ModaleChangementMotDePasseForce';
import { ModaleNouvelEtablissement } from './composants/mise_en_page/ModaleNouvelEtablissement';
import { NavigationMobileBasse } from './composants/mise_en_page/NavigationMobileBasse';
import { PaletteCommandes } from './composants/mise_en_page/PaletteCommandes';
import { WidgetCompteAReboursAbonnement } from './composants/mise_en_page/WidgetCompteAReboursAbonnement';
import { ModaleDon } from './composants/paiements/ModaleDon';
import { AssistantEtablissement } from './composants/assistant/AssistantEtablissement';
import { VueVerificationPublique } from './composants/public/VueVerificationPublique';
import { InstallPrompt } from './composants/pwa/InstallPrompt';
import { OfflineBanner } from './composants/pwa/OfflineBanner';
import { UpdateNotification } from './composants/pwa/UpdateNotification';
import {
  obtenir_duree_essai_gratuit,
  resoudre_statut_abonnement_saas,
} from './configuration/forfaits_saas';
import { DICTIONNAIRE_I18N, t_ui, utiliserTraduction } from './configuration/internationalisation';
import { obtenir_libelle_role_etablissement, PERMISSIONS_PAR_ROUTE } from './configuration/roles_permissions';
import { FournisseurErp, utiliserErp } from './contexte/ContexteErp';
import {
  capturer_paiement_paypal_api,
  est_mode_backend_actif,
} from './services/client_api_django';
import { VueActualites } from './modules/actualites/VueActualites';
import { VueAdmissions } from './modules/admissions/VueAdmissions';
import { VueBadges } from './modules/badges/VueBadges';
import { VueBibliothequeMateriels } from './modules/bibliotheque_materiels/VueBibliothequeMateriels';
import { VueCampusNumerique } from './modules/campus_numerique/VueCampusNumerique';
import { VueCommunication } from './modules/communication/VueCommunication';
import { VueComptes } from './modules/comptes/VueComptes';
import { VueDocuments } from './modules/documents/VueDocuments';
import { VueEmploisDuTemps } from './modules/emplois_du_temps/VueEmploisDuTemps';
import { VueFinances } from './modules/finances/VueFinances';
import { VueImportations } from './modules/importations/VueImportations';
import { VueMessagerie } from './modules/messagerie/VueMessagerie';
import { VueParametres } from './modules/parametres/VueParametres';
import { VuePedagogie } from './modules/pedagogie/VuePedagogie';
import { VueAdministrationPlateforme } from './modules/plateforme/VueAdministrationPlateforme';
import { VuePortails } from './modules/portails/VuePortails';
import { VueProfil } from './modules/profil/VueProfil';
import { VueRapports } from './modules/rapports/VueRapports';
import { VueRessourcesHumaines } from './modules/ressources_humaines/VueRessourcesHumaines';
import { VueRgpd } from './modules/rgpd/VueRgpd';
import { VueServicesAnnexes } from './modules/services_annexes/VueServicesAnnexes';
import { VueAnnuaireApprenants } from './modules/socle/VueAnnuaireApprenants';
import { VueAuditRoles } from './modules/socle/VueAuditRoles';
import { VueMoteurTerminologie } from './modules/socle/VueMoteurTerminologie';
import { VueStructureTarifs } from './modules/socle/VueStructureTarifs';
import { VueTableauDeBord } from './modules/socle/VueTableauDeBord';
import { VueStages } from './modules/stages/VueStages';

interface EtatLimiteErreur {
  a_erreur: boolean;
  message_erreur: string;
}

class LimiteErreurErp extends Component<{ children: ReactNode }, EtatLimiteErreur> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { a_erreur: false, message_erreur: '' };
  }

  static getDerivedStateFromError(erreur: Error): EtatLimiteErreur {
    return { a_erreur: true, message_erreur: erreur?.message || 'Erreur inattendue' };
  }

  componentDidCatch(erreur: Error, infos: ErrorInfo) {
    console.error('Limite d’erreur Klasik ERP :', erreur, infos);
  }

  render() {
    if (this.state.a_erreur) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
          <div className="max-w-md w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-red-600 dark:text-red-400">
              <ShieldAlert className="w-5 h-5 shrink-0" />
              <h1 className="text-base font-display font-bold">
                {t_ui("Récupération de session Klasik ERP")}
              </h1>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {t_ui("Une donnée locale obsolète a interrompu l’affichage (")}{this.state.message_erreur}{t_ui("). Réinitialisez le cache local pour restaurer immédiatement l’application.")}
            </p>
            <div className="flex flex-wrap gap-2">
              <Bouton
                variante="principal"
                taille="sm"
                onClick={() => {
                  localStorage.removeItem('klasik_etat_erp_v4');
                  localStorage.removeItem('klasik_session_v4');
                  window.location.reload();
                }}
              >
                {t_ui("Réinitialiser et recharger")}
              </Bouton>
              <Bouton
                variante="secondaire"
                taille="sm"
                onClick={() => this.setState({ a_erreur: false, message_erreur: '' })}
              >
                {t_ui("Réessayer")}
              </Bouton>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const CoquilleEspaceTravail: React.FC = () => {
  utiliserTraduction();
  const {
    configuration_plateforme,
    etablissement_actif,
    etablissements_accessibles,
    utilisateur_actif,
    id_role_actif,
    langue_active,
    route_active,
    a_permission,
    definir_route_active,
    definir_modale_nouvel_etablissement_ouverte,
    simuler_role_etablissement,
    basculer_statut_etablissement,
    session_support_active,
    quitter_session_support,
    deconnecter,
    ajouter_toast,
    rafraichir_donnees_etablissement_courant,
  } = utiliserErp();

  const [confirmation_deconnexion_ouverte, definir_confirmation_deconnexion_ouverte] =
    useState(false);
  const [modale_reactivation_ouverte, definir_modale_reactivation_ouverte] = useState(false);
  const [motif_reactivation, definir_motif_reactivation] = useState('');

  const textes = DICTIONNAIRE_I18N[langue_active];
  const duree_essai_gratuit = obtenir_duree_essai_gratuit(
    configuration_plateforme.parametres_systeme
  );
  const etablissement_suspendu = etablissement_actif.statut === 'SUSPENDU';
  const statut_abonnement_saas = resoudre_statut_abonnement_saas(etablissement_actif);
  const afficher_bandeau_essai_saas =
    !etablissement_suspendu &&
    a_permission('parametres:gerer') &&
    (statut_abonnement_saas === 'ESSAI_14J' ||
      statut_abonnement_saas === 'EN_ATTENTE_PAIEMENT');
  const permission_requise = PERMISSIONS_PAR_ROUTE[route_active];
  const acces_autorise =
    route_active === 'profil' || !permission_requise || a_permission(permission_requise);
  const administrateur_sans_etablissement =
    utilisateur_actif.est_super_admin_plateforme && etablissements_accessibles.length === 0;

  useEffect(() => {
    if (
      administrateur_sans_etablissement &&
      route_active !== 'plateforme' &&
      route_active !== 'profil'
    ) {
      definir_route_active('plateforme');
    }
  }, [administrateur_sans_etablissement, definir_route_active, route_active]);

  const ref_retour_paiement_traite = useRef<string | null>(null);
  useEffect(() => {
    if (typeof window === 'undefined' || !est_mode_backend_actif()) return;
    const params = new URLSearchParams(window.location.search);
    const etat_paiement = params.get('paiement');
    if (!etat_paiement) return;
    const order_id_pp = params.get('token') || params.get('paypal_order_id') || '';
    const etab_id_url = params.get('etab') || etablissement_actif.id;
    const cle = `${etat_paiement}:${etab_id_url}:${order_id_pp}`;
    if (ref_retour_paiement_traite.current === cle) return;
    ref_retour_paiement_traite.current = cle;

    const nettoyer_url = () => {
      const url_propre = new URL(window.location.href);
      url_propre.searchParams.delete('paiement');
      url_propre.searchParams.delete('ref');
      url_propre.searchParams.delete('token');
      url_propre.searchParams.delete('PayerID');
      url_propre.searchParams.delete('paypal_order_id');
      url_propre.searchParams.delete('etab');
      window.history.replaceState({}, '', url_propre.toString());
    };

    if (etat_paiement === 'annule') {
      ajouter_toast({
        titre: t_ui("Paiement annulé"),
        description: t_ui("Aucun montant n’a été débité. Vous pouvez réessayer à tout moment."),
        variante: 'info',
      });
      definir_route_active('parametres');
      nettoyer_url();
      return;
    }

    if (etat_paiement === 'succes' && order_id_pp) {
      void capturer_paiement_paypal_api(etab_id_url, order_id_pp)
        .then(async () => {
          await rafraichir_donnees_etablissement_courant(etab_id_url);
          ajouter_toast({
            titre: t_ui("Abonnement activé via PayPal"),
            description: t_ui("Votre paiement PayPal a été validé avec succès."),
            variante: 'success',
          });
          definir_route_active('parametres');
        })
        .catch((err) => {
          ajouter_toast({
            titre: t_ui("Validation PayPal impossible"),
            description:
              err instanceof Error
                ? err.message
                : t_ui("La capture du paiement PayPal a échoué."),
            variante: 'error',
          });
        })
        .finally(nettoyer_url);
    } else if (etat_paiement === 'succes') {
      void rafraichir_donnees_etablissement_courant(etab_id_url)
        .then(() => {
          ajouter_toast({
            titre: t_ui("Paiement reçu"),
            description: t_ui(
              "Votre abonnement est mis à jour automatiquement dès confirmation de la passerelle."
            ),
            variante: 'success',
          });
          definir_route_active('parametres');
        })
        .finally(nettoyer_url);
    }
  }, [
    etablissement_actif.id,
    ajouter_toast,
    definir_route_active,
    rafraichir_donnees_etablissement_courant,
  ]);

  const rendre_contenu = () => {
    if (
      administrateur_sans_etablissement &&
      route_active !== 'plateforme' &&
      route_active !== 'profil'
    ) {
      return (
        <Carte rembourrage="grand" className="max-w-xl">
          <div className="space-y-3">
            <h2 className="text-base font-display font-bold text-slate-900 dark:text-slate-100">
              {t_ui("Console de la plateforme prête")}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {t_ui("Aucun établissement n’est encore créé. Vous pouvez gérer la plateforme sans établissement et en créer un uniquement lorsque vous en aurez besoin.")}
            </p>
            <div className="flex flex-wrap gap-2">
              <Bouton variante="principal" taille="sm" onClick={() => definir_route_active('plateforme')}>
                {t_ui("Ouvrir la Console SaaS")}
              </Bouton>
              <Bouton
                variante="secondaire"
                taille="sm"
                onClick={() => definir_modale_nouvel_etablissement_ouverte(true)}
              >
                {t_ui("Créer un établissement")}
              </Bouton>
            </div>
          </div>
        </Carte>
      );
    }

    if (
      !utilisateur_actif.est_super_admin_plateforme &&
      etablissements_accessibles.length === 0
    ) {
      return (
        <Carte rembourrage="grand" className="max-w-xl">
          <div className="space-y-3">
            <h2 className="text-base font-display font-bold text-slate-900 dark:text-slate-100">
              {t_ui("Aucun établissement rattaché à votre compte")}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {t_ui("Par sécurité multi-établissements, vous ne pouvez accéder qu’aux établissements dont vous êtes membre. Créez votre propre établissement pour démarrer sur un espace vierge et isolé.")}
            </p>
            <div className="flex flex-wrap gap-2">
              <Bouton
                variante="principal"
                taille="sm"
                onClick={() => definir_modale_nouvel_etablissement_ouverte(true)}
              >
                {t_ui("Créer mon établissement")}
              </Bouton>
              <Bouton
                variante="secondaire"
                taille="sm"
                onClick={() => definir_confirmation_deconnexion_ouverte(true)}
              >
                {textes.deconnexion_accueil}
              </Bouton>
            </div>
          </div>
        </Carte>
      );
    }

    if (
      etablissement_suspendu &&
      !utilisateur_actif.est_super_admin_plateforme &&
      route_active !== 'plateforme'
    ) {
      return (
        <Carte rembourrage="grand" className="max-w-xl border-red-200 dark:border-red-900/60">
          <div className="flex items-start gap-3">
            <Ban className="w-6 h-6 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
            <div className="space-y-3">
              <div>
                <h2 className="text-base font-display font-bold text-slate-900 dark:text-slate-100">
                  {textes.titre_suspendu} — {etablissement_actif.nom_court}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                  {textes.description_suspendu}
                </p>
              </div>
              <Bouton
                variante="secondaire"
                taille="sm"
                onClick={() => definir_confirmation_deconnexion_ouverte(true)}
              >
                {textes.deconnexion_accueil}
              </Bouton>
            </div>
          </div>
        </Carte>
      );
    }

    if (!acces_autorise) {
      return (
        <Carte rembourrage="grand" className="max-w-xl">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-display font-bold text-slate-900 dark:text-slate-100">
                {t_ui("Accès restreint par vos permissions RBAC")}
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                {t_ui("Votre rôle actuel ne dispose pas de l’autorisation requise (")}
                <code className="font-mono text-xs">{permission_requise}</code>{t_ui(") pour consulter cet écran.")}
              </p>
              <div className="flex flex-wrap gap-2 mt-4">
                {utilisateur_actif.est_super_admin_plateforme && (
                  <Bouton
                    variante="secondaire"
                    taille="sm"
                    onClick={() => simuler_role_etablissement('DIRECTEUR')}
                  >
                    {t_ui("Revenir en vue Direction")}
                  </Bouton>
                )}
                <Bouton
                  variante="fantome"
                  taille="sm"
                  onClick={() =>
                    definir_route_active(
                      id_role_actif === 'PARENT'
                        ? 'portail_parent'
                        : id_role_actif === 'APPRENANT'
                          ? 'portail_apprenant'
                          : id_role_actif === 'ENSEIGNANT'
                            ? 'portail_enseignant'
                            : 'tableau_de_bord'
                    )
                  }
                >
                  {t_ui("Retour à mon espace autorisé")}
                </Bouton>
              </div>
            </div>
          </div>
        </Carte>
      );
    }

    switch (route_active) {
      case 'tableau_de_bord':
        return <VueTableauDeBord />;
      case 'apprenants':
        return <VueAnnuaireApprenants />;
      case 'structure':
        return <VueStructureTarifs />;
      case 'terminologie':
        return <VueMoteurTerminologie />;
      case 'roles_audit':
        return <VueAuditRoles />;
      case 'comptes':
        return <VueComptes />;
      case 'rgpd':
        return <VueRgpd />;
      case 'admissions':
        return <VueAdmissions />;
      case 'pedagogie':
        return <VuePedagogie />;
      case 'emplois_du_temps':
        return <VueEmploisDuTemps />;
      case 'stages':
        return <VueStages />;
      case 'badges':
        return <VueBadges />;
      case 'finances':
        return <VueFinances />;
      case 'ressources_humaines':
        return <VueRessourcesHumaines />;
      case 'documents':
        return <VueDocuments />;
      case 'communication':
        return <VueCommunication />;
      case 'messagerie':
        return <VueMessagerie />;
      case 'actualites':
        return <VueActualites />;
      case 'bibliotheque_materiels':
        return <VueBibliothequeMateriels />;
      case 'services':
        return <VueServicesAnnexes />;
      case 'importations':
        return <VueImportations />;
      case 'rapports':
        return <VueRapports />;
      case 'parametres':
        return <VueParametres />;
      case 'portail_parent':
        return <VuePortails type_portail="parent" />;
      case 'portail_apprenant':
        return <VuePortails type_portail="apprenant" />;
      case 'portail_enseignant':
        return <VuePortails type_portail="enseignant" />;
      case 'campus_numerique':
        return <VueCampusNumerique />;
      case 'plateforme':
        return <VueAdministrationPlateforme />;
      case 'profil':
        return <VueProfil />;
      default:
        return <VueTableauDeBord />;
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <BarreLaterale />

      <div className="flex-1 flex flex-col min-w-0">
        <BarreSuperieure />

        {session_support_active && (
          <div className="no-print bg-amber-50 dark:bg-amber-950/50 border-b border-amber-300 dark:border-amber-800 px-4 lg:px-6 py-2 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-amber-950 dark:text-amber-200 font-medium">
              <Eye className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                <strong>{t_ui("Mode support exceptionnel (lecture seule)")}</strong> —{' '}
                {etablissement_actif.nom_court} · {t_ui("Expire le")}{' '}
                <span className="font-mono">
                  {session_support_active.expire_le
                    ? new Date(session_support_active.expire_le).toLocaleString()
                    : '—'}
                </span>
              </span>
            </div>
            <Bouton variante="secondaire" taille="sm" onClick={quitter_session_support}>
              {t_ui("Quitter le mode support")}
            </Bouton>
          </div>
        )}

        {etablissement_suspendu && utilisateur_actif.est_super_admin_plateforme && (
          <div className="no-print bg-red-50 dark:bg-red-950/40 border-b border-red-200 dark:border-red-900/70 px-4 lg:px-6 py-2 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-red-800 dark:text-red-200 font-medium">
              <Ban className="w-4 h-4 text-red-600 shrink-0" />
              <span>
                <strong>{t_ui("Établissement suspendu :")}</strong> {etablissement_actif.nom} {t_ui("est actuellement verrouillé pour ses utilisateurs.")}
              </span>
            </div>
            <Bouton
              variante="secondaire"
              taille="sm"
              onClick={() => {
                definir_motif_reactivation('');
                definir_modale_reactivation_ouverte(true);
              }}
            >
              {textes.reactiver_etablissement}
            </Bouton>
          </div>
        )}

        {afficher_bandeau_essai_saas && (
          <div className="no-print bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-900/70 px-4 lg:px-6 py-2 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200 font-medium">
              <Clock className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                {statut_abonnement_saas === 'EN_ATTENTE_PAIEMENT' ? (
                  <>
                    <strong>{t_ui("Paiement SaaS en attente :")}</strong> {t_ui("forfait")}{' '}
                    {etablissement_actif.offre_saas} {t_ui("non encore réglé.")}
                  </>
                ) : (
                  <>
                    <strong>{t_ui("Essai gratuit {p0} jours :", { p0: duree_essai_gratuit })}</strong>{' '}
                    {t_ui("forfait")}{' '}
                    {etablissement_actif.offre_saas} {t_ui("actif sans paiement jusqu’au")}{' '}
                    <span className="font-mono">
                      {etablissement_actif.date_fin_essai_saas ?? t_ui("{p0} jours", { p0: duree_essai_gratuit })}
                    </span>
                    .
                  </>
                )}
              </span>
            </div>
            <Bouton
              variante="secondaire"
              taille="sm"
              onClick={() => definir_route_active('parametres')}
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>{t_ui("Valider le paiement ou passer au Gratuit")}</span>
            </Bouton>
          </div>
        )}

        <main className="flex-1 px-4 sm:px-6 lg:px-8 pt-5 pb-24 md:py-6 max-w-[1440px] w-full mx-auto">
          {rendre_contenu()}
        </main>
      </div>

      <NavigationMobileBasse />
      <PaletteCommandes />
      <WidgetCompteAReboursAbonnement />
      {!administrateur_sans_etablissement &&
        etablissements_accessibles.length > 0 &&
        etablissement_actif.id !== '__aucun__' && <AssistantEtablissement />}

      <ModaleConfirmationAction
        ouverte={confirmation_deconnexion_ouverte}
        sur_fermeture={() => definir_confirmation_deconnexion_ouverte(false)}
        sur_confirmation={deconnecter}
        tonalite="avertissement"
        icone="deconnexion"
        titre={t_ui("Confirmer la déconnexion")}
        sous_titre={t_ui("Session {p0}", { p0: configuration_plateforme.nom_plateforme })}
        description={t_ui("Vous êtes sur le point de fermer votre session active et de revenir vers l’accueil public de la plateforme.")}
        elements_impact={[
          { libelle: t_ui("Compte connecté"), valeur: utilisateur_actif.nom_complet },
          {
            libelle: t_ui("Rôle actif"),
            valeur: obtenir_libelle_role_etablissement(id_role_actif, etablissement_actif.type),
          },
          { libelle: t_ui("Établissement actif"), valeur: etablissement_actif.nom_court },
        ]}
        note_irreversible={t_ui("Vérifiez que vos saisies ou formulaires en cours ont bien été enregistrés avant de quitter.")}
        libelle_confirmation={t_ui("Oui, me déconnecter")}
        libelle_annulation={t_ui("Rester connecté")}
      />
      <Modale
        ouverte={modale_reactivation_ouverte}
        sur_fermeture={() => definir_modale_reactivation_ouverte(false)}
        titre={textes.reactiver_etablissement}
        sous_titre={etablissement_actif.nom}
        classe_largeur_max="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!motif_reactivation.trim()) return;
            basculer_statut_etablissement(etablissement_actif.id, motif_reactivation.trim());
            definir_modale_reactivation_ouverte(false);
          }}
          className="space-y-4 text-xs"
        >
          <div>
            <label className="block font-semibold mb-1">
              {t_ui("Motif de réactivation (journalisé en audit) *")}
            </label>
            <textarea
              rows={3}
              required
              minLength={3}
              value={motif_reactivation}
              onChange={(e) => definir_motif_reactivation(e.target.value)}
              placeholder={t_ui("Ex: Régularisation de facturation confirmée...")}
              className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Bouton
              type="button"
              variante="secondaire"
              taille="sm"
              onClick={() => definir_modale_reactivation_ouverte(false)}
            >
              {t_ui("Annuler")}
            </Bouton>
            <Bouton
              type="submit"
              variante="principal"
              taille="sm"
              disabled={motif_reactivation.trim().length < 3}
            >
              {textes.reactiver_etablissement}
            </Bouton>
          </div>
        </form>
      </Modale>
    </div>
  );
};

const RouteurPrincipal: React.FC = () => {
  utiliserTraduction();
  const {
    mode_affichage,
    verification_publique_ouverte,
    jeton_invitation_actif,
    chargement_session_backend,
  } = utiliserErp();

  return (
    <>
      <OfflineBanner />
      {verification_publique_ouverte ? (
        <VueVerificationPublique />
      ) : chargement_session_backend ? (
        <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300">
          <Loader2 className="w-6 h-6 animate-spin text-indigo-600 dark:text-indigo-400" />
          <span className="text-xs font-medium">{t_ui("Restauration de votre session...")}</span>
        </div>
      ) : mode_affichage === 'accueil' ? (
        <PageAccueil />
      ) : (
        <CoquilleEspaceTravail />
      )}
      <ModaleNouvelEtablissement />
      <ModaleDon />
      <EcranConnexion />
      {jeton_invitation_actif && <EcranActivationInvitation />}
      <ModaleChangementMotDePasseForce />
      <UpdateNotification />
      <InstallPrompt />
      <ConteneurNotificationsToast />
    </>
  );
};

export default function Application() {
  utiliserTraduction();
  return (
    <LimiteErreurErp>
      <FournisseurErp>
        <RouteurPrincipal />
      </FournisseurErp>
    </LimiteErreurErp>
  );
}
