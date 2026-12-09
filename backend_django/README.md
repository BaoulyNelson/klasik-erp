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
python manage.py makemigrations
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver 8000
```

## Branchement avec le frontend React / Vite

À la racine du projet (`.env` ou `.env.local`), deux modes de connexion au backend Django sont disponibles :

1. **Via le proxy Vite (recommandé en développement local, cookies `HttpOnly` et CSRF sur la même origine `http://localhost:3000`)** :
   ```env
   VITE_API_URL="/api"
   VITE_API_PROXY="http://127.0.0.1:8000"
   ```
2. **En direct vers le domaine API (production ou CORS)** :
   ```env
   VITE_API_URL="http://127.0.0.1:8000"
   ```
   En production HTTPS, configurez `DJANGO_CORS_ALLOWED_ORIGINS`, `DJANGO_CSRF_TRUSTED_ORIGINS`, `DJANGO_ALLOWED_HOSTS` et `DJANGO_SECURE_COOKIES=true` dans `backend_django/.env`.

3. **Mode aperçu autonome (sans backend)** :
   Laissez `VITE_API_URL=""` (valeur par défaut). Le frontend utilise alors le stockage local du navigateur avec les données de démonstration.

Puis démarrez le frontend :

```bash
npm install
npm run dev
```

## Vérification de la suite de tests backend

```bash
python manage.py check
python manage.py test api
```

