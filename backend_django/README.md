# Backend Django REST — Klasik ERP

Architecture Django / Django REST Framework alignée sur les modèles TypeScript (`src/modeles/erp.ts`), la matrice RBAC (`src/configuration/roles_permissions.ts`) et les validations internationales (`src/utilitaires/validation_metier.ts`).

## Structure des applications

- `config/` : Paramètres Django, JWT (`SimpleJWT`), CORS/CSRF, COOP (`same-origin-allow-popups` pour les popups Google), routage principal.
- `api/` : Socle multi-tenant (`TenantScopedViewSetMixin`), permissions RBAC (`PermissionTenantRBAC`), validateurs ISO (`pycountry`, `phonenumbers`, `zoneinfo`) et tests.
- `comptes/` : Modèle utilisateur personnalisé (`courriel` unique), affiliations par établissement, connexion JWT / Google OAuth.
- `etablissements/` : Configuration plateforme marque blanche, établissements multi-pays (`PRO` / `SCOLAIRE` / `UNIVERSITE`), création atomique.
- `scolarite/` : Unités académiques, apprenants, tuteurs, échéanciers, inscriptions (modification/annulation/archivage), enseignants, stages, soutenances, badges.
- `pedagogie/` : Éléments pédagogiques, évaluations/notes verrouillables, présences, emplois du temps, cahier de textes, calendrier académique.
- `finances/` : Paiements immuables avec référence manuelle, dépenses, bulletins de paie avec calcul brut/net côté serveur.
- `documents/` : Registre de documents officiels et vérification publique par empreinte QR.
- `communication/` : Annonces, actualités, messagerie directe, notifications.
- `campus_numerique/` : Ressources LMS, devoirs, grilles d'évaluation, remises.
- `services_annexes/` : Bibliothèque, emprunts, infirmerie, discipline, cantine/transport, inventaire, prêts, anciens étudiants, congés RH.
- `securite/` : Journal d'audit, consentements et demandes RGPD, journaux d'importation.

## Démarrage local (Windows / macOS / Linux)

```bash
cd backend_django
python -m venv .venv
# Windows : .venv\Scripts\activate
# Linux/macOS : source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver 8000
```

Vérification de la suite de tests :

```bash
python manage.py check
python manage.py test api
```
