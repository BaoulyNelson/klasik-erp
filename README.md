# Backend Django REST — Klasik ERP

Architecture Django / Django REST Framework alignée sur les modèles TypeScript (`src/modeles/erp.ts`), la matrice RBAC (`src/configuration/roles_permissions.ts`) et les validations internationales (`src/utilitaires/validation_metier.ts`).

## Structure des applications

- `config/` : Paramètres Django, JWT (`SimpleJWT`), CORS/CSRF, COOP (`same-origin-allow-popups` pour les popups Google), routage principal.
- `api/` : Socle multi-tenant (`TenantScopedViewSetMixin`), permissions RBAC (`PermissionTenantRBAC`), validateurs ISO (`pycountry`, `phonenumbers`, `zoneinfo`) et tests.
- `comptes/` : Modèle utilisateur personnalisé (`courriel` unique), affiliations par établissement et connexion OAuth Google avec jetons JWT vérifiés par Django.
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
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver 8000
```

## Configuration de la base de données

Le backend exige MySQL. Configurez-le via `DATABASE_URL` ou les variables `DB_ENGINE`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST` et `DB_PORT`. PyMySQL est inclus dans `requirements.txt`.

Le serveur local MariaDB 10.4 nécessite Django 4.2. Cette version de Django n'est plus maintenue et ne prend pas officiellement en charge Python 3.13; cette configuration ne doit pas être déployée en production. Pour un déploiement sécurisé, mettez MariaDB à niveau vers 10.5 ou supérieur avant de revenir à une version Django maintenue.

Pour le MySQL local, utilisez les identifiants de votre serveur MySQL. Pour PythonAnywhere, récupérez l'hôte et le mot de passe dans l'onglet **Databases**, créez une base, puis définissez dans le `.env` privé de l'application :

```env
DB_ENGINE=mysql
DB_NAME=yourusername$klasik_erp
DB_USER=yourusername
DB_PASSWORD=your_mysql_password
DB_HOST=yourusername.mysql.pythonanywhere-services.com
DB_PORT=3306
```

Remplacez les valeurs d'exemple par celles fournies dans **Databases**. Le nom complet de la base PythonAnywhere inclut le nom d'utilisateur suivi de `$`. Ne commitez jamais le `.env`. Après configuration, exécutez `python manage.py migrate` sur la base de production seulement après avoir vérifié son nom et effectué une sauvegarde.

## Branchement avec le frontend React / Vite

À la racine du projet (`.env` ou `.env.local`), deux modes de connexion au backend Django sont disponibles :

1. **Via le proxy Vite (recommandé en développement local, cookies `HttpOnly` et CSRF sur la même origine `http://localhost:3000`)** :
   ```env
   VITE_API_URL="/api"
   VITE_API_PROXY="http://127.0.0.1:8000"
   FRONTEND_URL="http://127.0.0.1:3000"
   ```
   `FRONTEND_URL` permet au lien « Voir le site » de l’admin Django de revenir à l’accueil sans fermer la session; le bouton « Mon espace » permet ensuite de reprendre la console. `APP_URL` sert de valeur de repli uniquement lorsque `FRONTEND_URL` est absent.
2. **En direct vers le domaine API (production ou CORS)** :
   ```env
   VITE_API_URL="http://127.0.0.1:8000"
   ```
   En production HTTPS, configurez `DJANGO_CORS_ALLOWED_ORIGINS`, `DJANGO_CSRF_TRUSTED_ORIGINS`, `DJANGO_ALLOWED_HOSTS` et `DJANGO_SECURE_COOKIES=true` dans le `.env` privé à la racine.

3. **Mode aperçu autonome (sans backend)** :
   Laissez `VITE_API_URL=""` (valeur par défaut). Le frontend utilise alors le stockage local du navigateur avec les données de démonstration.

Puis démarrez le frontend :

```bash
npm install
npm run dev
```

Pour servir le frontend et l’API Django sur le même domaine en production, activez `DJANGO_SERVE_FRONTEND=true` et construisez les assets avec `VITE_API_URL=/api npm run build` avant `python manage.py collectstatic --noinput`. Django sert les routes React, WhiteNoise sert les fichiers compilés depuis `dist`, et les routes `/api/` et `/admin/` restent gérées par Django.

La connexion Google utilise le flux OAuth 2.0 Authorization Code côté serveur avec PKCE et redirection complète, sans script externe avant le clic. Configurez `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` et `PUBLIC_APP_URL`; `GOOGLE_OAUTH_REDIRECT_URI` peut être défini explicitement ou calculé depuis la requête. Les noms historiques `DJANGO_GOOGLE_*` restent acceptés pour la compatibilité. L’URI de callback exacte doit être autorisée dans Google Cloud Console. Django valide l’identité Google, synchronise les cookies JWT HttpOnly et redirige vers la page appropriée avec `Cache-Control: no-store`.

L’assistant IA utilise `GEMINI_API_KEY` uniquement côté serveur. Ne placez jamais ce secret dans une variable `VITE_*` ni dans le code frontend. Le fichier `.env.example` liste les variables Google et Gemini attendues sans contenir de secret.

L’onglet **Identité & Marque blanche** de l’administration plateforme permet de définir le nom, le logo et les couleurs de la marque. Avec le frontend servi par Django (`DJANGO_SERVE_FRONTEND=true`), ces réglages alimentent aussi le titre du navigateur, les icônes et le manifeste PWA. Sans logo compatible, les icônes Klasik ERP par défaut sont conservées.

L’administration backend reprend cette identité de marque; en l’absence de personnalisation, elle conserve le nom et l’icône Klasik ERP (`public/icon.svg`).

## Documentation API (OpenAPI / Swagger) & fonctionnalités avancées

- **Schéma OpenAPI** : `GET /api/schema/`
- **Interface Swagger UI** : `GET /api/docs/` (ouverte en local avec `DJANGO_DEBUG=true` ou via `DJANGO_EXPOSE_API_DOCS=true`, sinon réservée aux sessions authentifiées)
- **Réinitialisation mot de passe par code OTP** : `POST /api/auth/password/reset/` et `POST /api/auth/password/reset/confirm/` (code 6 chiffres haché SHA-256, validité 15 min, verrouillage après 5 tentatives). Configurez `DJANGO_EMAIL_*` dans `.env` pour l'envoi SMTP en production (console backend par défaut en développement). Choisissez `DJANGO_EMAIL_USE_TLS` ou `DJANGO_EMAIL_USE_SSL`, jamais les deux. `DJANGO_DEFAULT_FROM_EMAIL` est prioritaire sur son alias `DEFAULT_FROM_EMAIL`; `SERVER_EMAIL` configure l'expéditeur des courriels d'erreur Django.
- **Stockage sécurisé de fichiers multi-tenant** : `POST /api/etablissements/<id>/fichiers/` (limite 25 Mo, filtrage extensions actives, journal d'audit) et `GET /api/fichiers/<uuid>/` (`X-Content-Type-Options: nosniff`, accès isolé à l'établissement).

## Télémétrie du Hub Super-Admin

Le backend expose `GET /api/superadmin/telemetry/summary/` pour les appels serveur-à-serveur du Hub. Dans le `.env` privé, configurez `TELEMETRY_TOKEN_SHA256` avec le hash SHA-256 du jeton dédié à Klasik ERP (plusieurs hash peuvent être séparés par des virgules lors d'une rotation). Le jeton en clair doit être enregistré uniquement dans le Hub, jamais dans le dépôt. Après modification du `.env`, rechargez l'application WSGI PythonAnywhere.

Pour générer un jeton et son hash localement :

```bash
python -c "import secrets,hashlib; t=secrets.token_urlsafe(48); print('JETON:', t); print('HASH SHA-256:', hashlib.sha256(t.encode()).hexdigest())"
```

Quand la base est disponible, la réponse ajoute `tenants`, `subscriptions` et `users`. Les établissements supprimés sont exclus; le MRR en USD reprend les tarifs mensuels de `ConfigurationPlateforme`. Les encaissements sont les paiements validés dans les 30 derniers jours, selon `traite_le`. Les essais arrivant à échéance sous 7 jours, paiements en attente et échéances dépassées sont comptés séparément. L'activité utilisateur s'appuie sur la dernière activité enregistrée ou la dernière connexion.

## Provisionnement rapide d'un compte de test

```bash
python manage.py creer_compte_test --courriel admin@ecole.org --nom "Directeur Test" --role DIRECTEUR --etablissement etab-epm
# Ou compte Super-Admin plateforme :
python manage.py creer_compte_test --courriel super@klasik-erp.org --super-admin
```

## Déploiement Docker Compose (MySQL + Gunicorn + Nginx) et sauvegarde

À la racine du dépôt, créez un fichier privé `.env.docker` contenant `MYSQL_PASSWORD`, `MYSQL_ROOT_PASSWORD` et `DJANGO_SECRET_KEY`, puis lancez :

```bash
docker compose --env-file .env.docker up -d --build
```

Sauvegarde MySQL compressée avec rétention automatique (par défaut 14 jours). Exécutez-la dans l'environnement qui contient `mysqldump` et le `.env` de l'application :

```bash
python scripts/backup_mysql.py --output-dir backups --keep-days 14
```

## Vérification de la suite de tests backend

```bash
python manage.py check
python manage.py test api
```
