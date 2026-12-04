# DépôtPro — Backend : plan de mise en œuvre par lots

API **Symfony 7.4 + API Platform** qui sert la PWA (`../frontend/`). Ce document décrit, lot par lot, tout ce qu'il faut construire, dans l'ordre, et d'où vient chaque choix.

Documents d'entrée : `../README.md` (rôles et espaces), `../docs/schema-base-de-donnees.md` (tables, hors-ligne, synchronisation), la maquette `../template/` (écrans), `../docs/questionnaire-visite-depot-boissons.md` (points à confirmer sur le terrain).

---

## 0. Règle de ce plan : rien d'inventé

Chaque brique reprend un code **déjà en production ou en recette** dans nos projets. La colonne « Source » indique où lire le modèle avant d'écrire. Ce qui n'existe dans aucun projet est marqué **[nouveau]** et listé au §3 pour validation.

### 0.1 Projets de référence

| Projet | Chemin | Ce qu'on y prend |
|---|---|---|
| **auto-moto** (API) | `C:\wamp64\www\auto-moto\api` | **Référence principale de l'architecture API** : Symfony 7.4 + API Platform 5, JWT + jeton de rafraîchissement, UUID v7, isolation par filtre Doctrine, extensions Doctrine par rôle, voters, State Processors / Providers, processeur transactionnel, numérotation sans trou, PDF dompdf, erreurs problem+json, tests sur base `_test`, plan par lots (`docs/plan-fonctionnalites.md`) |
| **qoutur** (API) | `C:\wamp64\www\qoutur-repo\api` | **Impersonation** : `ImpersonationController` (JWT émis au nom de la cible avec le claim `impersonatedBy`), `ImpersonationGuardSubscriber` (écritures sensibles bloquées), `ImpersonationLog` |
| **mimmo** | `C:\wamp64\www\mimmo` | Socle maison : `Logger/Log` + `SessionRequestProcessor`, `Utils/{Base,Params,Constants}`, commande unique **`app:cron`** + `Service/Schedule/{TaskRunner,CronExpression}`, **`app:admin:create`**, passerelle de paiement derrière une interface (`Service/Payment/PaymentGatewayInterface`, `PayConnectGateway`, `FakePaymentGateway`, `PaymentReconciler`), Messenger + Notifier (`Notification/`, `Handler/`) |
| **azome** | `C:\wamp64\www\azome-repo` | `REGLES-METIERS.md` à part du README, `messenger.yaml` / `notifier.yaml`, `DataFixtures/`, `tests/` |
| **nassina** | `C:\wamp64\www\nassina-repo` | Socle historique : `Cache/`, `File/` (Local / FTP), `Service/I*Service` (interface + constantes), `Subscriber/LocaleSubscriber` |
| **satis-oqsf-apiplatform** | `C:\wamp64\www\satis-oqsf-apiplatform` | Deuxième exemple API Platform 4 + JWT : `Subscriber/ApiExceptionSubscriber`, `Doctrine/SoftDeleteFilter` + `SoftDeleteFilterSubscriber`, `Validator/SanitizePhone` |
| **payconnect** | `C:\wamp64\www\payconnect-repo` | Intégration MTN MoMo (`Provider/Momo/MtnMomoClient`, `SandboxMomoAdapter`), webhooks (`Service/Webhook`) |
| Skill **symfony-twig** | `~/.claude/skills/symfony-twig` | Conventions maison : `.env.example` commenté, préfixe de **toutes** les tables + `schema_filter`, journaux sous `var/log`, migrations seule source du schéma, `.gitignore` commenté, vérifications de fin (§ Étape 11). La partie Twig (gabarits d'écrans, formulaires AJAX) **ne s'applique pas** : les écrans sont dans la PWA |

### 0.2 Paramètres du projet

| Paramètre | Valeur |
|---|---|
| Dossier | `C:\wamp64\www\depotpro\backend` |
| Préfixe des tables | `dp_` (y compris `dp_doctrine_migration_versions` et `dp_messenger_messages`) |
| Base | `depotprodb` ; tests : `depotprodb_test` |
| URL locale | `http://localhost/depotpro/backend/public/` (barre finale obligatoire) |
| PHP | version exacte du PHP d'Apache de WAMP → `config.platform.php` |
| Rôles | plateforme : `ROLE_SUPER_ADMIN`, `ROLE_IMPERSONATOR` ; dépôt : `ROLE_PROPRIETAIRE`, `ROLE_GERANT`, `ROLE_VENDEUR`, `ROLE_MAGASINIER` (voir `../README.md`) |
| Langue | `fr` (messages d'erreur de l'API en français) |

### 0.3 Règle de livraison d'un lot

Comme dans auto-moto : un lot se livre **complet** — migration, ressources API, règles métier, tests fonctionnels, mise à jour de `README.md` (tableau des ressources) et de `REGLES-METIERS.md`, export OpenAPI pour le frontend — et ses **critères d'acceptation** sont vérifiés avant de passer au suivant. Le frontend avance en parallèle, un lot derrière (voir `../frontend/PLAN-PAR-LOTS.md`).

Ordre : 0 → 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9 → 10 → 11, puis 12 et 13. Jalons au §4.

---

## 1. Architecture cible

### 1.1 Arborescence

Reprise de `auto-moto/api` (structure API Platform) complétée par le socle maison de mimmo :

```
backend/
├── .env.example             modèle commenté (skill symfony-twig, Étape 3)
├── .php-cs-fixer.dist.php
├── README.md                installation, ressources de l'API, format des erreurs, tests (modèle : auto-moto/api/README.md)
├── REGLES-METIERS.md        règles appliquées par le code (modèle : azome-repo/REGLES-METIERS.md)
├── CLAUDE.md
├── config/
│   ├── jwt/                 clés JWT (non versionnées)
│   ├── params.yaml
│   ├── services.yaml
│   └── packages/            api_platform, doctrine, doctrine_migrations, security, lexik_jwt_authentication,
│                            gesdinet_jwt_refresh_token, nelmio_cors, monolog, messenger, notifier, framework
├── docs/
│   ├── MIGRATIONS.md
│   ├── sql/                 scripts de DONNÉES uniquement
│   └── postman/
├── migrations/
├── public/index.php
├── src/
│   ├── Command/             app:admin:create, app:cron, app:stock:rebuild, tâches métier
│   ├── Controller/          fichiers binaires seulement (PDF, contenu des fichiers) — comme auto-moto
│   ├── DataFixtures/        données de démonstration (comptes de chaque rôle)
│   ├── Doctrine/
│   │   ├── Filter/          DepotFilter (isolation par dépôt, modèle SchoolFilter)
│   │   └── Extension/       restrictions de lecture par rôle (modèle OwnerExtension, SiteExtension)
│   ├── Dto/                 entrées / sorties des opérations sur mesure (SyncBatch, CashReport…)
│   ├── Entity/              BaseEntity + entités (tables dp_*) + ressources API Platform en attributs
│   ├── Enum/                statuts et types (stockés en VARCHAR)
│   ├── EventSubscriber/     ThrottleSubscriber (limitation de débit de la connexion)
│   ├── Handler/             traitements Messenger (alertes WhatsApp, rapport journalier)
│   ├── Logger/              Log, SessionRequestProcessor (mimmo)
│   ├── Notification/        messages Messenger / Notifier
│   ├── Repository/
│   ├── Security/            UserProvider, Voter/
│   ├── Serializer/          RoleContextBuilder (groupes selon le rôle)
│   ├── Service/             DepotContext, StockService, ClientLedgerService, SyncService, NumberingService,
│   │   │                    PdfRenderer, AuditLogger, Throttle…
│   │   ├── Payment/         MobileMoneyGatewayInterface + implémentation réelle + Fake (mimmo)
│   │   ├── Messaging/       WhatsAppSenderInterface + implémentation réelle + Fake
│   │   └── Schedule/        TaskRunner, CronExpression (mimmo)
│   ├── State/
│   │   ├── Processor/       règles à l'écriture + TransactionalProcessor
│   │   └── Provider/        /me, rapports, caisse, tableau de bord
│   ├── Subscriber/          EntitySubscriber, AuditSubscriber, JwtSubscriber, DepotFilterSubscriber,
│   │                        ImpersonationGuardSubscriber, ApiExceptionSubscriber
│   ├── Utils/               Base, Params, Constants (mimmo)
│   └── Validator/           SanitizePhone (satis), contraintes métier
├── templates/pdf/           ticket 80 mm, rapport de caisse, bon de réception, rapport d'inventaire
├── tests/
│   ├── bootstrap.php        recrée depotprodb_test, refuse toute base sans suffixe _test (auto-moto)
│   ├── Fixtures/TestData.php  deux dépôts pour tester l'isolation
│   ├── Unit/
│   └── Functional/
└── var/log/
```

### 1.2 Principes (sources)

| Principe | Source |
|---|---|
| Une entité = une ressource API Platform déclarée en attributs ; règles d'écriture dans des **State Processors**, lectures calculées dans des **State Providers** | auto-moto `src/State/` |
| Toute écriture dans **une seule transaction** (`TransactionalProcessor` décorant `api_platform.state_processor.locator`) | auto-moto `src/State/Processor/TransactionalProcessor.php` |
| Identifiant **UUID v7** en `BINARY(16)`, dates `created` / `updated` dans `BaseEntity` | auto-moto `src/Entity/BaseEntity.php` |
| **Isolation par dépôt** : filtre SQL Doctrine activé à chaque requête, dépôt lu dans le jeton, renseigné automatiquement à la création | auto-moto `Doctrine/Filter/SchoolFilter.php`, `Subscriber/SchoolFilterSubscriber.php`, `Entity/SchoolScopedInterface.php` + `SchoolScopedTrait.php` |
| Restrictions de lecture par rôle (un vendeur ne voit que sa caisse, un magasinier pas les prix d'achat) | auto-moto `Doctrine/Extension/OwnerExtension.php`, `SiteExtension.php`, `Serializer/RoleContextBuilder.php` (groupes `staff:read`) |
| Droits fins par objet | auto-moto `Security/Voter/` |
| Montants en FCFA **entiers**, soldes **jamais stockés** sauf en cache recalculable | auto-moto `REGLES` § Finances, `../docs/schema-base-de-donnees.md` §1 |
| Paiement / encaissement **en ajout seul** : ni modification ni suppression, annulation tracée | auto-moto `PaymentCancelProcessor` |
| Numéros séquentiels sans trou ni doublon, sous verrou dans la transaction | auto-moto `Service/NumberingService.php`, `Entity/Sequence.php` |
| Erreurs `application/problem+json`, `violations[]` par champ | auto-moto README § Format des erreurs ; satis `Subscriber/ApiExceptionSubscriber.php` |
| Journal d'audit automatique | auto-moto `Subscriber/AuditSubscriber.php`, `Service/AuditLogger.php`, `Entity/AuditLog.php` |
| Une seule ligne de crontab : `app:cron` | mimmo `Command/RunScheduledTasksCommand.php` |
| Service externe derrière une interface + implémentation `Fake` en local | mimmo `Service/Payment/` ; skill symfony-twig § Service externe |

---

## 2. Les lots

---

### Lot 0 — Fondations du projet

**Objectif** : un projet Symfony + API Platform démarrable, configuré à la manière maison, avec le socle commun, sans métier.

| # | Étape | Source |
|---|---|---|
| 0.1 | `composer create-project symfony/skeleton:"7.4.*" backend` dans `depotpro/` | skill symfony-twig, Étape 1 |
| 0.2 | Dépendances : `api-platform/symfony`, `api-platform/doctrine-orm`, `lexik/jwt-authentication-bundle`, `gesdinet/jwt-refresh-token-bundle`, `nelmio/cors-bundle`, `doctrine/orm`, `doctrine/doctrine-bundle`, `doctrine/doctrine-migrations-bundle`, `symfony/security-bundle`, `symfony/validator`, `symfony/serializer`, `symfony/uid`, `symfony/monolog-bundle`, `symfony/messenger`, `symfony/doctrine-messenger`, `symfony/notifier`, `symfony/http-client`, `dompdf/dompdf`, `league/flysystem-bundle`, `symfony/twig-bundle` (gabarits PDF uniquement). Dev : `symfony/maker-bundle`, `doctrine/doctrine-fixtures-bundle`, `phpunit/phpunit`, `symfony/browser-kit`, `api-platform/test`, `symfony/debug-bundle`, `symfony/web-profiler-bundle`, `friendsofphp/php-cs-fixer` | `auto-moto/api/composer.json` ; Messenger/Notifier : `mimmo/composer.json` |
| 0.3 | `composer.json` : `"php": ">=8.2"`, `config.platform.php` = PHP d'Apache de WAMP, `sort-packages: true` | skill symfony-twig, Étape 1 |
| 0.4 | `.env.example` commenté variable par variable : `APP_ENV`, `APP_DEBUG`, `APP_SECRET`, `APP_URL` (barre finale), `DB_DRIVER`, `DB_HOST`, `DB_PORT`, `DB_NAME=depotprodb`, `DB_USER`, `DB_PASSWORD`, `DB_SERVER_VERSION`, `JWT_SECRET_KEY`, `JWT_PUBLIC_KEY`, `JWT_PASSPHRASE`, `CORS_ALLOW_ORIGIN`, `MEDIA_STORAGE_DIR`, `MESSENGER_TRANSPORT_DSN` (table `dp_messenger_messages`), `WHATSAPP_*`, `MOMO_*` (vides = fonction désactivée). `.env` jamais versionné | skill symfony-twig, Étape 3 ; liste des variables : `auto-moto/api/README.md` § Configuration |
| 0.5 | `config/packages/doctrine.yaml` : identifiants depuis l'environnement, `utf8mb4`, **InnoDB imposé**, `schema_filter: ~^dp_~`, base de test suffixée `_test`, caches en prod | `auto-moto/api/config/packages/doctrine.yaml` + skill (`schema_filter`) |
| 0.6 | `doctrine_migrations.yaml` : table `dp_doctrine_migration_versions` | skill symfony-twig, Étape 3 |
| 0.7 | `api_platform.yaml` : formats jsonld + json, `docs_formats` (dont `jsonopenapi`), `patch_formats` merge-patch, clé JWT dans Swagger, `stateless: true`, pagination 30 / max 200 / taille par le client, `vary` avec `Authorization` | `auto-moto/api/config/packages/api_platform.yaml` |
| 0.8 | `lexik_jwt_authentication.yaml` (TTL 1 h, `user_id_claim: username`), `gesdinet_jwt_refresh_token.yaml` (30 jours, usage unique, jetons hachés), `nelmio_cors.yaml` (origine depuis `CORS_ALLOW_ORIGIN`). Clés : `php bin/console lexik:jwt:generate-keypair` (procédure OpenSSL Windows du README auto-moto) | `auto-moto/api/config/packages/` + README § Installation |
| 0.9 | `monolog.yaml` : journaux de prod sous `%kernel.logs_dir%`, un fichier par usage | skill symfony-twig, Étape 3 |
| 0.10 | Socle : `Entity/BaseEntity` (UUID v7, `created`, `updated`), `Subscriber/EntitySubscriber` (mise à jour de `updated`), `Logger/Log` + `SessionRequestProcessor`, `Utils/{Base,Params,Constants}`, `State/Processor/TransactionalProcessor`, `Subscriber/ApiExceptionSubscriber` (problem+json) | auto-moto (`BaseEntity`, `EntitySubscriber`, `TransactionalProcessor`) ; mimmo (`Logger`, `Utils`) ; satis (`ApiExceptionSubscriber`) |
| 0.11 | **Adaptation hors-ligne de `BaseEntity`** : le constructeur accepte un UUID fourni par l'appareil (`__construct(?Uuid $id = null)`), sinon génère un v7. Nécessaire pour que les ventes créées hors ligne gardent leur identifiant (`../docs/schema-base-de-donnees.md` §1) | **[nouveau]** — adaptation d'auto-moto |
| 0.12 | `tests/bootstrap.php` : supprime / recrée `depotprodb_test` depuis le mapping, refuse toute base sans suffixe `_test` ; `tests/Functional/AppApiTestCase.php` (client authentifié par rôle) | `auto-moto/api/tests/bootstrap.php`, `tests/Functional/AppApiTestCase.php` |
| 0.13 | `.gitignore` commenté (`.env*`, `config/jwt/*.pem`, `var/`, dumps SQL, environnements Postman « live ») | skill symfony-twig, Étape 8 |
| 0.14 | `README.md` (stack, installation, configuration, tests, structure), `REGLES-METIERS.md`, `CLAUDE.md`, `docs/MIGRATIONS.md` | `auto-moto/api/README.md`, `azome-repo/REGLES-METIERS.md` |
| 0.15 | Contrat pour le frontend : `php bin/console api:openapi:export --output=../frontend/openapi.json` après chaque lot | `auto-moto/portal/README.md` |
| 0.16 | Dépôt Git `develop`, CI : `phpunit`, `lint:container`, `doctrine:schema:validate` | auto-moto `plan-fonctionnalites.md` Lot 0.1 |

**Acceptation** : `/api/docs` s'affiche ; `php bin/console lint:container` et `doctrine:schema:validate` passent ; `vendor/bin/phpunit` tourne (suite vide) sur `depotprodb_test`.

---

### Lot 1 — Comptes, rôles, dépôts, appareils

**Objectif** : se connecter, savoir qui on est, dans quel dépôt, avec quel rôle ; isoler les données de chaque dépôt.

| # | Étape | Source |
|---|---|---|
| 1.1 | Entités `Depot` (nom, ville, téléphone, IFU, RCCM, `consigneCasier`, `delaiRetourJours`, `horairesEquipes` JSON), `Utilisateur` (téléphone = identifiant, email facultatif, mot de passe haché, `codePin` haché, `plateforme`, `actif`, `mustChangePassword`), `Appareil` (dépôt, libellé, `prefixeTicket`, `dernierCompteurTicket`, `derniereSynchroLe`, `actif`), `RefreshToken` | `../docs/schema-base-de-donnees.md` §3.1 ; `auto-moto/api/src/Entity/{DrivingSchool,User,RefreshToken}.php` |
| 1.2 | **Rattachement par dépôt** : table `dp_membership` (utilisateur, dépôt, rôle, statut) au lieu d'un seul `depot_id` sur l'utilisateur — un propriétaire peut avoir plusieurs dépôts, un gérant peut changer de dépôt. Les rôles plateforme restent dans `Utilisateur.roles` | auto-moto `Entity/Membership.php`, `Enum/MemberRole.php` (met à jour le schéma, voir §3) |
| 1.3 | `Security/UserProvider` : charge par téléphone (format local `97 00 00 00` → `+22997000000`) ou email, puis le rôle du **dépôt actif porté par le jeton** | `auto-moto/api/src/Security/UserProvider.php` ; `Validator/SanitizePhone` de satis |
| 1.4 | `security.yaml` : pare-feu `main` stateless, `json_login` sur `/api/auth/login`, `jwt`, `refresh_jwt` sur `/api/auth/refresh` ; `access_control` (login, refresh, docs publics ; `^/api/admin` → `ROLE_SUPER_ADMIN` ; `^/api/support` → `ROLE_IMPERSONATOR` ; reste `IS_AUTHENTICATED_FULLY`) ; `role_hierarchy` du README | `auto-moto/api/config/packages/security.yaml` ; hiérarchie : `../README.md` § Hiérarchie Symfony |
| 1.5 | `Subscriber/JwtSubscriber` : ajoute au jeton le dépôt actif (`depot`), le rôle et l'appareil (`device`) ; changement de dépôt par `POST /api/auth/refresh` avec `depot` | auto-moto `Subscriber/JwtSubscriber.php` (claim `school`) |
| 1.6 | `Doctrine/Filter/DepotFilter` + `Subscriber/DepotFilterSubscriber` + `Entity/DepotScopedInterface` / `DepotScopedTrait` : toute table métier porte `depot_id`, filtrée et renseignée automatiquement. Désactivé pour les rôles plateforme sur `/api/admin` | auto-moto `SchoolFilter`, `SchoolFilterSubscriber`, `SchoolScopedInterface`, `SchoolScopedTrait` |
| 1.7 | `GET /api/me` (State Provider) : compte, rôles, dépôt actif, liste de ses dépôts, appareil, `mustChangePassword` | auto-moto `State/Provider/MeProvider.php` |
| 1.8 | Enregistrement d'un appareil : `POST /api/appareils` (gérant) ; l'identifiant est généré par la PWA à l'installation ; un appareil désactivé ne peut plus se connecter ni synchroniser | **[nouveau]** (schéma §3.1) |
| 1.9 | PIN hors ligne : `PATCH /api/me/pin` (PIN haché) ; `GET /api/appareils/{id}/utilisateurs` renvoie, pour les utilisateurs autorisés sur l'appareil, les **empreintes** de PIN que la PWA vérifie sans réseau | **[nouveau]** (schéma §4) |
| 1.10 | Limitation de débit de la connexion (5 échecs → blocage temporaire) | auto-moto `EventSubscriber/ThrottleSubscriber.php`, `Service/Throttle.php` |
| 1.11 | Voters `DepotVoter`, `UserVoter` (un gérant ne modifie pas le propriétaire ; un vendeur ne modifie que son compte) | auto-moto `Security/Voter/SchoolVoter.php`, `UserVoter.php` |
| 1.12 | `Command/CreateAdminCommand` (`app:admin:create`) : Super-admin ou Support (`--support`), idempotente : nom, prénom, email, téléphone, mot de passe obligatoires (demandés s'ils manquent) | mimmo `Command/CreateAdminCommand.php` |
| 1.13 | Fixtures : un compte par rôle (Super-admin, Support, Propriétaire de 2 dépôts, Gérant, Vendeur, Magasinier), mot de passe commun, tableau dans le README | auto-moto README § Comptes de démonstration |
| 1.14 | Tests : connexion, renouvellement, changement de dépôt, **un utilisateur du dépôt A ne voit rien du dépôt B**, appareil désactivé refusé | auto-moto `tests/Functional/{AuthenticationTest,SchoolIsolationTest}.php` |

**Acceptation** : chaque compte de démonstration se connecte et `/api/me` renvoie son rôle ; le test d'isolation entre deux dépôts est vert.

---

### Lot 2 — Impersonation (Super-admin et Support)

**Objectif** : « se connecter en tant que » un utilisateur de dépôt, tracé et borné (règles du README § Impersonation).

| # | Étape | Source |
|---|---|---|
| 2.1 | Entités `SessionImpersonation` (impersonateur, cible, dépôt, motif, `ecritureAutorisee`, début, expiration, fin, IP, user-agent) et `SupportDepot` (dépôts confiés à un Support). Identifiants des personnes gardés même si un compte est supprimé | qoutur `Domain/Impersonation/Entity/ImpersonationLog.php` (identifiants scalaires) ; schéma §3.4 |
| 2.2 | `GET /api/support/depots?q=`, `GET /api/support/depots/{id}/utilisateurs` : cibles impersonnables (actives, jamais un compte plateforme ; Support limité à `SupportDepot`) | qoutur `ImpersonationController::companies()`, `tailors()` |
| 2.3 | `POST /api/support/impersonations` (`cible`, `motif`, `ecriture`) : contrôles, création de la session, **JWT émis au nom de la cible** avec les claims `impersonator` et `imp_session`, durée 30 min, **sans jeton de rafraîchissement** ; n'évince pas la vraie session de la cible | qoutur `ImpersonationController::login()` (`createFromPayload` + `impersonatedBy`) |
| 2.4 | `DELETE /api/support/impersonations/{id}` : fin de session (`fin_le`) | **[nouveau]** (qoutur s'arrête à l'expiration du jeton) |
| 2.5 | `Subscriber/ImpersonationGuardSubscriber` : en impersonation, refuse toute écriture si la session n'a pas `ecritureAutorisee` ; refuse toujours mot de passe, PIN, rôles, nouvelle impersonation, `/api/sync` | qoutur `Infrastructure/Security/ImpersonationGuardSubscriber.php` (liste `SENSITIVE`, filtre sur les méthodes d'écriture) |
| 2.6 | `impersonateur_id` renseigné automatiquement sur les écritures et dans le journal d'audit | **[nouveau]** — extension de l'`AuditSubscriber` d'auto-moto |
| 2.7 | `GET /api/admin/impersonations` (Super-admin, toutes) ; `GET /api/impersonations` (propriétaire : celles faites sur son dépôt) | qoutur `AdminImpersonationController::logs()` |
| 2.8 | Tests : Support refusé hors de ses dépôts, cible plateforme refusée, écriture refusée en lecture seule, jeton expiré après 30 min, trace complète | — |

**Acceptation** : un Support ouvre l'espace d'une vendeuse en lecture seule ; toute écriture répond 403 ; la session apparaît dans le journal du propriétaire.

---

### Lot 3 — Référentiel : produits, prix, clients, fournisseurs

**Objectif** : le catalogue et les fiches que la PWA télécharge pour travailler hors ligne.

| # | Étape | Source |
|---|---|---|
| 3.1 | `Produit` (nom, format, `categorie` Enum, `unitesParCasier`, `consigne`, code-barres, couleur, abréviation, actif), `PrixProduit` (historique : achat, vente, `valableDu`, saisi par), `Fournisseur`, `Client` (type Enum, quartier, téléphone, `plafondCredit`, soldes en cache) | schéma §3.1 ; données de démo : `../template/assets/app.js` (PRODUITS, CLIENTS) |
| 3.2 | Énumérations PHP stockées en VARCHAR (`CategorieProduit`, `TypeClient`…) | auto-moto `src/Enum/` ; skill (pas d'ENUM natif) |
| 3.3 | Recherche `q` et tri `order[champ]` homogènes sur les listes (produits, clients) | auto-moto README § Listes ; `tests/Functional/CollectionSearchTest.php` |
| 3.4 | **Synchronisation différentielle** : filtre `updated[after]` sur chaque ressource du référentiel + suppression logique (`supprimeLe`) pour que les appareils apprennent les suppressions | auto-moto (filtre `updated[after]` du code de la route, plan Lot 5.6) ; satis `Doctrine/SoftDeleteFilter.php` |
| 3.5 | Verrou optimiste (`version`) sur `Client` et `Produit` : 409 si la version envoyée est dépassée | **[nouveau]** (schéma §5, conflits) |
| 3.6 | Groupes de sérialisation : `prixAchat` et marges invisibles pour vendeur et magasinier | auto-moto `Serializer/RoleContextBuilder.php` |
| 3.7 | Modification des prix réservée gérant / propriétaire (crée une ligne `PrixProduit`, ne modifie jamais l'ancienne) | auto-moto (ajout seul, `TrainingProgram` versionné) |
| 3.8 | Fixtures : 8 produits et 8 clients de la maquette | `../template/assets/app.js` |
| 3.9 | Tests : vendeur sans prix d'achat, `updated[after]` ne renvoie que les changements, suppression visible par la synchro | — |

**Acceptation** : la PWA peut télécharger produits, prix courants et clients, puis seulement les changements.

---

### Lot 4 — Journaux de stock et de comptes clients

**Objectif** : la « vérité comptable » : stocks et soldes calculés à partir des mouvements (schéma §1 et §3.3).

| # | Étape | Source |
|---|---|---|
| 4.1 | `MouvementStock` (type Enum, `deltaPleins`, `deltaVides`, source, utilisateur, appareil, impersonateur, `creeLe`, `recuLe`) et `EcritureClient` (type Enum, montant, casiers, source) — **ajout seul** : aucune opération PATCH / DELETE exposée | schéma §3.3 ; principe d'ajout seul : auto-moto (livret, paiements) |
| 4.2 | `Stock` (cache) et soldes de `Client` (cache) mis à jour dans la même transaction que le mouvement | **[nouveau]** — même mécanisme transactionnel qu'auto-moto |
| 4.3 | `Service/StockService` et `Service/ClientLedgerService` : seule porte d'écriture des journaux (les processeurs des lots suivants les appellent) | modèle `I*Service` + `BaseService` (nassina / mimmo) |
| 4.4 | `Command/RebuildStockCommand` (`app:stock:rebuild`) : recalcule stocks et soldes depuis les journaux et signale tout écart avec le cache | **[nouveau]** ; format de commande : mimmo `Command/` (`#[AsCommand]`, docblock d'usage) |
| 4.5 | `GET /api/stocks` (lecture seule), `GET /api/mouvement_stocks` (filtres produit, type, période), `GET /api/clients/{id}/ecritures` | auto-moto (ressources en lecture + filtres) |
| 4.6 | Déclaration de casse : `POST /api/casses` (magasinier) → mouvement `casse` | maquette `stocks.html` (mouvement « Casse ») |
| 4.7 | Tests : deux sorties concurrentes sur le même produit → stock exact ; `app:stock:rebuild` ne trouve aucun écart | modèle : auto-moto `NumberingConcurrencyTest` (processus parallèles) |

**Acceptation** : le stock affiché est toujours égal à la somme des mouvements, même sous écritures concurrentes.

---

### Lot 5 — Ventes, paiements et caisse

**Objectif** : l'écran `vente.html` et la clôture `caisse.html`, en ligne (le hors-ligne arrive au Lot 6 et réutilise ces processeurs).

| # | Étape | Source |
|---|---|---|
| 5.1 | `SessionCaisse` (ouverture, fond, attendus par mode calculés, compté, écart, justification, statut), `Vente` + `LigneVente` (prix unitaire et prix d'achat **figés**), `Paiement` (mode Enum : espèces, MTN MoMo, Moov Money, crédit, virement ; référence externe ; `rapproche`) | schéma §3.2 ; maquette `vente.html`, `caisse.html` |
| 5.2 | **Numéro de ticket** `C1-000231` : préfixe de l'appareil + compteur ; tiré sur l'appareil hors ligne, vérifié unique côté serveur | numérotation : auto-moto `NumberingService` ; préfixe appareil **[nouveau]** |
| 5.3 | `State/Processor/VenteProcessor` : recalcule sous-total, casiers consignés, consigne due (`manque × consigneCasier` ou au compte client), total ; écrit mouvements de stock (pleins −, vides +) et écritures client ; refuse le crédit et « au compte » pour le client comptoir | règles de la maquette `../template/assets/app.js` (`initVente`) |
| 5.4 | Plafond de crédit : en ligne, refus au-delà sauf gérant (`depasserPlafond` + motif) | README § Matrice des droits |
| 5.5 | Annulation de vente : `POST /api/ventes/{id}/annuler` (gérant, motif) → mouvements inverses, rien n'est supprimé | auto-moto `PaymentCancelProcessor` |
| 5.6 | Encaissement d'une créance : `POST /api/paiements` sans vente | auto-moto `PaymentProcessor` |
| 5.7 | Caisse : `GET /api/rapport-caisse?session=` (attendus par mode, ventes à crédit, emballages de la journée), `POST /api/sessions_caisse/{id}/cloturer` (compté, justification) ; aucune vente datée dans une session clôturée | auto-moto `CashReportProvider`, `CashClosingProcessor` (« pas de paiement dans une caisse clôturée ») |
| 5.8 | PDF : ticket 80 mm et rapport de caisse (`templates/pdf/`), montant en lettres | auto-moto `Service/PdfRenderer.php`, `ReceiptPdfController` (format `ticket`), `Service/FrenchNumber.php` |
| 5.9 | Droits : vendeur = sa session seulement (extension Doctrine) ; gérant = toutes | auto-moto `OwnerExtension` |
| 5.10 | Tests : la vente de la maquette (10 Beaufort + 5 Coca, 12 vides rendus) donne le total attendu ; crédit refusé au comptoir ; annulation rétablit stock et solde ; caisse clôturée verrouillée | — |

**Acceptation** : une vente faite depuis Swagger met à jour stock, vides, solde client et caisse ; le ticket PDF s'imprime.

---

### Lot 6 — Synchronisation hors ligne

**Objectif** : recevoir les opérations faites sans réseau, une fois et une seule (schéma §1, §4, §5).

| # | Étape | Source |
|---|---|---|
| 6.1 | `OperationSync` (id fourni par l'appareil, appareil, utilisateur, type, charge JSON, statut `appliquee` / `rejetee` / `conflit`, message, `recuLe`, `traiteLe`) | schéma §3.4 |
| 6.2 | `POST /api/sync` (`Dto/SyncBatch`) : traite le lot **dans l'ordre**, **une transaction par opération** ; une opération déjà connue renvoie son résultat précédent (idempotence) | idempotence par clé client : auto-moto plan Lot 4.7 + `portal/src/offline/queue.ts` ; endpoint groupé **[nouveau]** |
| 6.3 | Types acceptés : `vente.creer`, `paiement.creer`, `casse.declarer`, `reception.compter`, `inventaire.compter`, `caisse.cloturer`, `client.creer` — chacun délègue au processeur du lot correspondant (aucune règle dupliquée) | **[nouveau]** |
| 6.4 | Contrôles différés → **alertes**, pas de rejet : stock négatif, plafond dépassé, heure de l'appareil éloignée de `recuLe` ; rejet seulement pour appareil ou utilisateur désactivé | schéma §5 (tableau des conflits) |
| 6.5 | Refus de `/api/sync` sous impersonation (Lot 2.5) | README § Impersonation |
| 6.6 | `Appareil.derniereSynchroLe` mis à jour ; `GET /api/appareils/{id}/synchro` (opérations en attente, rejetées) pour le Support et le gérant | **[nouveau]** |
| 6.7 | Tests : même lot envoyé deux fois → une seule vente ; deux appareils vendent le dernier casier → deux ventes + alerte ; appareil désactivé → `rejetee` | — |

**Acceptation** : 50 ventes créées « hors ligne » (UUID fournis) et renvoyées trois fois donnent exactement 50 ventes.

---

### Lot 7 — Réception fournisseur

**Objectif** : l'écran `appro.html`, avec comptage à l'aveugle.

| # | Étape | Source |
|---|---|---|
| 7.1 | `Reception` (fournisseur, `numeroBl`, `numeroCommande`, `numeroFacture`, immatriculation, vides rendus, consigne, statut) + `LigneReception` (facturée, comptée, écart) | schéma §3.2 |
| 7.2 | **À confirmer sur le terrain** : quel document apporte le camion (bon de commande, facture, BL) — questionnaire, question 40. Les champs `numero*` restent facultatifs jusque-là | `../docs/questionnaire-visite-depot-boissons.md` |
| 7.3 | Comptage à l'aveugle : les quantités facturées ne sont **jamais** renvoyées au magasinier (groupe de sérialisation) ; le serveur calcule l'écart à la validation | `../docs/propositions-innovation-depot-boissons.md` §2 ; groupes : auto-moto `RoleContextBuilder` |
| 7.4 | Photo / scan du document : `MediaObject` (téléversement multipart, lecture par adresse signée, jamais public) | auto-moto `Entity/MediaObject.php`, `MediaObjectProcessor`, `MediaVoter`, `Controller/MediaContentController.php`, `Serializer/MultipartDecoder.php` |
| 7.5 | Validation (gérant) → mouvements d'entrée (pleins +, vides −) ; alerte si écart | — |
| 7.6 | PDF du bon de réception | auto-moto `PdfRenderer` |
| 7.7 | Tests : le magasinier ne voit pas les quantités facturées ; écart calculé ; stock mis à jour à la validation seulement | — |

**Acceptation** : la réception de la maquette (150 Béninoise, 80 Castel, 40 Malta) produit les bons mouvements et l'alerte d'écart.

---

### Lot 8 — Inventaire

**Objectif** : l'écran `inventaire.html` : comptage pleins + vides, écarts, motifs, validation par une autre personne.

| # | Étape | Source |
|---|---|---|
| 8.1 | `Inventaire` (à l'aveugle, compté par, validé par, statut) + `LigneInventaire` (théoriques **photographiés par le serveur à la validation**, comptés, écarts, valeur, motif Enum) | schéma §3.2 ; motifs : maquette `app.js` (`initInventaire`) |
| 8.2 | Saisie possible hors ligne (`inventaire.compter` du Lot 6) ; validation **en ligne uniquement** | schéma §5 |
| 8.3 | Validation : motif obligatoire pour chaque écart ; valideur ≠ compteur ; mouvements `inventaire` ; alerte | maquette (« écart sans motif ») |
| 8.4 | PDF du rapport d'inventaire | auto-moto `PdfRenderer` |
| 8.5 | Tests : théorique jamais exposé en mode aveugle ; validation refusée sans motif ou par la même personne | — |

**Acceptation** : l'inventaire de la maquette (Castel −3, Guinness −2 vides…) se valide et ajuste le stock.

---

### Lot 9 — Clients et crédits

**Objectif** : l'écran `clients.html` : dettes en argent et en emballages, plafonds, retours, relances.

| # | Étape | Source |
|---|---|---|
| 9.1 | `GET /api/clients` avec soldes, retard (`plusAncienneDetteLe`), état (à jour, retard, plafond dépassé) | maquette `app.js` (`initClients`) |
| 9.2 | Retour d'emballages : `POST /api/clients/{id}/retours-emballages` → écriture client (casiers −) + mouvement (vides +) | schéma §3.3 |
| 9.3 | Relance (unitaire ou groupée) : file de notification (Lot 10) | auto-moto `NotificationService` ; mimmo `RemindUnpaidRentCommand` |
| 9.4 | `GET /api/clients/impayes` : du plus ancien retard au plus récent | auto-moto `OverdueProvider` |
| 9.5 | Tests : solde exact après vente à crédit, paiement partiel, retour d'emballages | auto-moto `FinanceTest` |

**Acceptation** : la fiche « Maquis Le Bon Coin » de la maquette se reconstitue à partir de ses écritures.

---

### Lot 10 — Alertes, notifications WhatsApp et tâches planifiées

**Objectif** : prévenir le propriétaire (proposition « alertes WhatsApp ») et faire tourner les tâches sans intervention.

| # | Étape | Source |
|---|---|---|
| 10.1 | `Alerte` (type Enum, gravité, message, source, `envoyeeWhatsappLe`, `lueLe`) créée par les lots 5 à 9 | schéma §3.4 |
| 10.2 | Préférences d'alerte par dépôt (types activés, destinataires, heure du rapport) | maquette `parametres.html` (onglet Alertes) |
| 10.3 | Envoi asynchrone : message `Notification/*` + `Handler/*` (`#[AsMessageHandler]`), le message porte l'identifiant du dépôt (jamais lu en session) | mimmo `Notification/UnpaidHousingNotification.php`, `Handler/UnpaidHousingNotificationHandler.php` ; `messenger.yaml`, `notifier.yaml` d'azome / mimmo |
| 10.4 | `Service/Messaging/WhatsAppSenderInterface` + implémentation réelle + `FakeWhatsAppSender` (local) ; clé dans `.env` | modèle mimmo `Service/Payment/` (interface + Fake) |
| 10.5 | **Fournisseur WhatsApp à choisir** (moteur de chatbot WhatsApp maison cité dans les propositions, ou WhatsApp Business API) | `../docs/propositions-innovation-depot-boissons.md` §1.4 ; voir §3 |
| 10.6 | `app:cron` unique + table `dp_scheduled_task` + `TaskRunner` : envoi des alertes, rapport journalier, rapprochement mobile money (Lot 12), contrôle `app:stock:rebuild` nocturne | mimmo `RunScheduledTasksCommand`, `Service/Schedule/` |
| 10.7 | Rapport journalier (CA, caisse, emballages, écarts) envoyé à la clôture ou à l'heure réglée | maquette `caisse.html` (« envoyé automatiquement au propriétaire ») |
| 10.8 | Tests : une alerte créée produit un message (sender Fake) ; une tâche non due ne s'exécute pas | mimmo `tests/Handler/` |

**Acceptation** : un écart d'inventaire validé envoie (en Fake) le message de l'aperçu de `parametres.html`.

---

### Lot 11 — Rapports et tableaux de bord

**Objectif** : les écrans `index.html` (tableau de bord) et `rapports.html`.

| # | Étape | Source |
|---|---|---|
| 11.1 | `GET /api/tableau-de-bord?date=` : ventes du jour, casiers pleins, vides au dépôt et chez les clients, créances, alertes du jour, dernières ventes, niveaux de stock | maquette `index.html` ; auto-moto `Controller/DashboardController.php` |
| 11.2 | `GET /api/rapports/ventes?periode=semaine\|mois\|trimestre` : CA, marge (prix figés), casiers, panier moyen, modes de paiement, ventes par produit, bilan emballages, vendeurs, pertes | maquette `rapports.html` (`initRapports`) ; State Provider : auto-moto `CashReportProvider` |
| 11.3 | Vue consolidée multi-dépôts pour le propriétaire (`?depot=all`) | auto-moto (vue consolidée compagnie / site) |
| 11.4 | Exports CSV | auto-moto plan Lot 7 |
| 11.5 | Tests : chiffres d'un jeu de données connu | auto-moto `ExamTest` (statistiques sur jeu fixe) |

**Acceptation** : le tableau de bord et les rapports de la maquette se remplissent avec les données de démonstration.

---

### Lot 12 — Paiements mobile money (MTN MoMo, Moov Money)

**Objectif** : rapprocher automatiquement les paiements mobiles déclarés en caisse.

| # | Étape | Source |
|---|---|---|
| 12.1 | `Service/Payment/MobileMoneyGatewayInterface` + implémentation réelle + `FakeMobileMoneyGateway` ; alias dans `services.yaml` | mimmo `Service/Payment/{PaymentGatewayInterface,PayConnectGateway,FakePaymentGateway}.php` |
| 12.2 | Passage par **PayConnect** (notre passerelle) plutôt qu'un appel direct à l'opérateur | payconnect `Provider/Momo/MtnMomoClient.php`, `SandboxMomoAdapter.php` ; mimmo `PayConnectGateway` |
| 12.3 | Rapprochement : `Paiement.referenceExterne` vérifiée, `rapproche = true` ; non rapproché à la clôture → alerte | mimmo `Service/Payment/PaymentReconciler.php`, `Command/ReconcilePaymentsCommand.php` |
| 12.4 | Tâche `app:cron` toutes les 5 min | mimmo (« la maille de la réconciliation des paiements ») |
| 12.5 | Tests avec la passerelle Fake | mimmo `tests/Service/` |

**Acceptation** : un paiement MTN MoMo saisi en caisse passe « rapproché » sans action humaine (en Fake).

---

### Lot 13 — Super-admin, abonnements, mise en production

| # | Étape | Source |
|---|---|---|
| 13.1 | `/api/admin/depots` (création avec propriétaire, suspension), `/api/admin/abonnements` (pack, modules, statut), `/api/admin/appareils`, `/api/admin/synchro` (appareils en retard, opérations en conflit) ; filtre dépôt levé | auto-moto `Controller/AdminSchoolController.php`, `State/Provider/AdminSchoolsProvider.php` |
| 13.2 | Modules par pack (Essentiel, Contrôle, Premium) : refus 403 explicite si le module n'est pas souscrit | `../docs/propositions-innovation-depot-boissons.md` §5 ; **[nouveau]** |
| 13.3 | `GET /api/audit_logs` (gérant : son dépôt ; Super-admin : tout) | auto-moto `Entity/AuditLog.php` |
| 13.4 | Production : `APP_ENV=prod`, clés JWT, `CORS_ALLOW_ORIGIN` = domaine de la PWA, journaux `var/log`, ligne de crontab `app:cron`, migrations seules, `api_platform.enable_docs: false` en prod | satis `api_platform.yaml` (`when@prod`) ; skill symfony-twig Étapes 6 et 11 |
| 13.5 | Conformité : déclaration APDP, durée de conservation des journaux | `../docs/propositions-innovation-depot-boissons.md` §6 |
| 13.6 | Vérification finale : `cache:clear`, `lint:container`, `lint:yaml config`, `debug:router`, `doctrine:schema:validate`, `doctrine:schema:update --dump-sql` (« Nothing to update »), `php-cs-fixer --dry-run`, `phpunit` | skill symfony-twig, Étape 11 |

**Acceptation** : un nouveau dépôt créé par le Super-admin est utilisable de bout en bout par ses comptes, sur le serveur de recette.

---

## 3. Points à valider (non couverts par un projet existant)

| # | Point | Proposition | Lot |
|---|---|---|---|
| 1 | Identifiant fourni par l'appareil (`BaseEntity` accepte un UUID) | Indispensable au hors-ligne ; contrôler qu'il est bien un UUID v7 et inconnu | 0 |
| 2 | Table `dp_membership` au lieu de `utilisateur.depot_id` | Reprendre le modèle `am_membership` d'auto-moto ; **mettre à jour `../docs/schema-base-de-donnees.md`** | 1 |
| 3 | Vérification du PIN hors ligne par empreinte téléchargée | Empreinte lente (Argon2 / bcrypt) ; PIN à 6 chiffres ; appareil désactivable | 1 |
| 4 | Endpoint groupé `/api/sync` | Plutôt qu'un appel par action comme auto-moto, car une caisse peut cumuler des dizaines de ventes hors ligne | 6 |
| 5 | Fin explicite d'impersonation et sessions en écriture pour le Super-admin | qoutur ne bloque que des chemins sensibles et n'a pas de mode écriture | 2 |
| 6 | Fournisseur WhatsApp | Moteur maison (propositions §1.4) ou WhatsApp Business API | 10 |
| 7 | Document apporté par le camion | Réponse à la question 40 du questionnaire | 7 |

## 4. Jalons

| Jalon | Lots | Ce qu'on peut montrer |
|---|---|---|
| J1 | 0, 1, 2, 3 | Connexion de chaque rôle, isolation entre dépôts, impersonation tracée, catalogue téléchargeable |
| J2 | 4, 5, 6 | Ventes et caisse, en ligne puis hors ligne, sans doublon ; stocks et soldes justes |
| J3 | 7, 8, 9 | Réception et inventaire à l'aveugle, crédits clients et emballages |
| J4 | 10, 11, 12, 13 | Alertes WhatsApp, rapports, mobile money, back-office Super-admin, recette |
