# DépôtPro — API (backend)

API **Symfony 7.4 + API Platform 5** de DépôtPro, logiciel de gestion des dépôts de boissons (ventes au casier, emballages consignés, crédits clients, caisse, réceptions, inventaires, mode hors ligne). Elle sert la PWA `../frontend/`.

Plan de réalisation : [`PLAN-PAR-LOTS.md`](PLAN-PAR-LOTS.md) · règles métier appliquées par le code : [`REGLES-METIERS.md`](REGLES-METIERS.md) · migrations : [`docs/MIGRATIONS.md`](docs/MIGRATIONS.md).

## Stack

| | |
|---|---|
| Framework | Symfony 7.4, API Platform 5, Doctrine ORM 3 (tables préfixées `dp_`, `schema_filter`) |
| Base | MySQL 9.1 (WAMP, port 3306) ou MariaDB 11.5 ; tests sur `depotprodb_test` |
| Sécurité | JWT (LexikJWT, 1 h) + jeton de rafraîchissement (Gesdinet, 30 j, usage unique, haché) |
| Asynchrone | Messenger (file `dp_messenger_messages`) + une seule ligne de crontab `app:cron` |
| PDF | Dompdf (ticket 80 mm, rapport de caisse, bon de réception, rapport d'inventaire) |
| Fichiers | Flysystem (stockage privé, adresses signées) |

## Installation

```bash
composer install
cp .env.example .env                 # renseigner APP_SECRET, DB_*, JWT_PASSPHRASE
# Clés JWT. Sous Windows, si OpenSSL ne trouve pas sa configuration, utiliser l'openssl de WSL / Git Bash :
#   openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:4096 -aes256 -pass pass:<JWT_PASSPHRASE> -out config/jwt/private.pem
#   openssl pkey -in config/jwt/private.pem -passin pass:<JWT_PASSPHRASE> -pubout -out config/jwt/public.pem
php bin/console lexik:jwt:generate-keypair
php bin/console doctrine:database:create
php bin/console doctrine:migrations:migrate
php bin/console doctrine:fixtures:load      # données de démonstration (comptes ci-dessous)
```

URL locale (WampServer, `public/.htaccess` fourni) : `http://localhost/depotpro/backend/public/` — documentation interactive : `/api/docs`.

Sans Apache : `php -S 127.0.0.1:8000 -t public`.

Premier Super-admin en production : `php bin/console app:admin:create "Nom" "Prénom" email@exemple.com +22990000001 "MotDePasse"` (`--support` pour un compte Support). Les cinq champs sont obligatoires ; un champ absent est demandé (mot de passe masqué). Le compte se connecte sur `/admin/connexion`, par téléphone ou par email.

Mot de passe perdu d'un compte plateforme : pas de « Code oublié » (il alerte les responsables d'un dépôt, qu'un Super-admin ou un Support n'a pas). Sur le serveur : `php bin/console app:admin:reset-password +22990000001 "Provisoire1"` (téléphone ou email ; mot de passe demandé, masqué, s'il est absent). Le mot de passe posé est provisoire : sessions révoquées, nouveau mot de passe exigé à la connexion, réinitialisation au journal d'audit.

Tâches planifiées (une seule ligne) : `* * * * * cd /chemin/backend && php bin/console app:cron >> var/log/cron.log 2>&1`

## Configuration (`.env`)

| Variable | Rôle |
|---|---|
| `APP_ENV`, `APP_DEBUG`, `APP_SECRET` | Environnement Symfony |
| `APP_URL` | Adresse publique, barre finale obligatoire (liens générés en ligne de commande) |
| `APP_TIMEZONE` | `Africa/Porto-Novo` (horaires des équipes, rapports du jour) |
| `DB_DRIVER`, `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_SERVER_VERSION` | Base (`depotprodb`) |
| `JWT_SECRET_KEY`, `JWT_PUBLIC_KEY`, `JWT_PASSPHRASE` | Clés JWT (`config/jwt/`, non versionnées) |
| `CORS_ALLOW_ORIGIN` | Origine de la PWA (expression régulière) |
| `MEDIA_STORAGE_DIR` | Fichiers téléversés (scans de BL) |
| `MESSENGER_TRANSPORT_DSN` | File asynchrone (`doctrine://…table_name=dp_messenger_messages`) |
| `WHATSAPP_API_URL`, `WHATSAPP_API_TOKEN` | Passerelle WhatsApp ; vide = envoi simulé (`var/log/whatsapp.log`) |
| `MAILER_DSN` | Serveur SMTP (Symfony Mailer) : `smtps://utilisateur%40domaine:motdepasse@mail20.lwspanel.com:465` (LWS, SSL implicite) ; `null://null` = aucun envoi (tests) |
| `MAILER_FROM`, `MAILER_FROM_NAME` | Expéditeur de tous les emails (`noreply@nakod.net`, « DépôtPro ») |
| `SESSION_TTL` | Durée d’une session en secondes, comptée depuis la connexion (défaut `14400` = 4 h) |
| `MOMO_API_URL`, `MOMO_API_KEY` | Passerelle PayConnect (MTN MoMo, Moov) ; vide = passerelle simulée |

## Comptes de démonstration

Le téléphone se saisit au format local (`97 00 00 03`) ou international. Les comptes dépôt se connectent avec un **code à 4 chiffres** (qui sert aussi au déverrouillage hors ligne) ; le Super-admin et le Support avec un **mot de passe**, sur leur propre page **`/admin/connexion`** de la PWA (corps de `POST /auth/login` avec `platform: true` ; un compte qui passe par la mauvaise page est refusé comme un identifiant incorrect).

| Rôle | Téléphone | Nom | Dépôt(s) | Connexion | Espace PWA |
|---|---|---|---|---|---|
| Super-admin | `+22990000001` | DépôtPro Admin | — (tous) | mot de passe **`DepotPro2026!`** | `/admin` |
| Support | `+22990000002` | Aïcha Support | Fifadji confié | mot de passe **`DepotPro2026!`** | `/support` |
| Propriétaire | `+22997000001` | Marcel Houngbo | Fifadji **et** Calavi | code **`2580`** | `/proprietaire` |
| Gérant | `+22997000002` | Arnaud Kpadonou | Fifadji | code **`2580`** | `/gerant` |
| Vendeur | `+22997000003` | Grâce Adjovi | Fifadji | code **`2580`** | `/vente` |
| Magasinier | `+22997000004` | Rodrigue Dossou | Fifadji | code **`2580`** | `/magasin` |
| Gérant | `+22997000005` | Sylvie Agossou | Calavi | code **`2580`** | `/gerant` |
| Vendeur | `+22997000006` | Paul Zinsou | Calavi | code **`2580`** | `/vente` |
| Directrice | `+22997000007` | Bernadette Tossou | tous les sites (DIRECTOR) | code **`2580`** | `/direction` |
| Gérant | `+22997000008` | Rachidi Kiki | Fifadji **et** Calavi (écran « Choisir un site ») | code **`2580`** | `/gerant` |

> **Modèle multi-compagnies** (étape 2) : Fifadji et Calavi sont les deux sites de la compagnie **Sodebo Distribution**. Le propriétaire est un **OWNER** de compagnie : il arrive sur la vue « Tous les sites » (`site` vide), choisit la compagnie / le site via le jeton (`company`, `site`), et entre dans un site pour les opérations. Le Super-admin crée une compagnie, son premier site et son propriétaire par `POST /api/admin/companies`, puis les sites suivants par `POST /api/admin/sites`.

> **Base chargée avant le passage au code à 4 chiffres** (migration `Version20261202120000` appliquée sans recharger les données) : les comptes dépôt se connectent **une dernière fois avec l'ancien mot de passe `DepotPro2026!`**, puis l'application leur fait choisir leur code. Pour retrouver le code `2580` partout : `php bin/console doctrine:fixtures:load` (remplace toutes les données).
>
> **Comptes créés dans l'application** : il n'y a pas de mot de passe commun. Le responsable qui crée le compte (ou réinitialise le code) choisit un **code provisoire** à 4 chiffres, affiché à l'écran et envoyé par WhatsApp (simulé en développement : `var/log/whatsapp.log`) ; l'utilisateur le remplace à sa première connexion.

Appareils : « Caisse 1 » (préfixe `C1`, id `01938a00-0000-7000-8000-000000000c01`), « Tablette magasin » (`M1`, id `01938a00-0000-7000-8000-000000000a01`).
Données : les 8 produits et 8 clients de la maquette, une semaine de ventes, une réception SOBEBRA comptée en attente de validation.

## Ressources de l'API

Toutes sous `/api`, JSON-LD (`application/ld+json`) ou JSON. Authentification : `Authorization: Bearer <jeton>`.

| Lot | Ressource / route | Rôle minimum | Remarques |
|---|---|---|---|
| 1 | `POST /auth/login` `{username, password, site?, device?}` | public | `password` = code à 4 chiffres (compte métier) ou mot de passe (plateforme). Réponse : `token`, `refresh_token`, `company`, `site`, `roles`, `mustChangePassword` |
| 1 | `POST /auth/refresh` `{refresh_token, company?, site?, device?}` | public | Changement de contexte : `company` seul = « Tous les sites » (OWNER, DIRECTOR) ; `site` = entrer dans un site. Ne prolonge pas la session (4 h fixes, `SESSION_TTL`) |
| 1 | `POST /auth/forgot-code` `{identifier}` | public | Code perdu : alerte `code_request` aux responsables ; réponse 202 identique que le compte existe ou non ; 5 demandes / IP / 15 min |
| 1 | `GET /me` · `PATCH /me/password` `{oldSecret?, newSecret}` | tous | `/me` donne `activeCompany`, `companies`, `activeSite`, `sites` (avec leur compagnie et le rôle). Tant que le code est provisoire, l'API ne répond qu'à ces deux routes (403) |
| 1 | `GET /companies` · `GET/PATCH /companies/{id}` | membre / propriétaire | Le propriétaire modifie les coordonnées de sa compagnie (raison sociale, IFU, RCCM, contact, devise), pas son statut |
| 1 | `/sites`, `/users`, `/memberships` | gérant | Membres du site (tous les sites en vue « Tous les sites ») ; `siteName` vide = rôle de compagnie. `POST /users` : rôle de site dans le site actif, ou `director` (propriétaire seul, sans site). `PATCH /users/{id}` `{plainPassword}` = code provisoire |
| 1 | `GET /admin/users?codeRequested=true` · `PATCH /admin/users/{id}` `{plainPassword}` | Super-admin | Demandes de code de tous les comptes et réinitialisation |
| 1 | `/devices` · `GET /devices/{id}/users` · `GET /devices/{id}/sync` | gérant / tous | Empreintes bcrypt des codes pour le déverrouillage hors ligne |
| 2 | `POST /support/impersonations` · `DELETE /support/impersonations/{id}` | Support | JWT 30 min, claims `impersonator`, `imp_session`, sans rafraîchissement |
| 2 | `GET /support/companies?q=`, `/support/sites?company=&q=`, `/support/sites/{id}/users`, `/support/users?q=` | Support | Compagnie, puis site, puis utilisateur ; limité aux sites confiés |
| 2 | `GET /support/sites/{id}/diagnostic` | Support, Super-admin | Fiche de diagnostic d'un site |
| 2 | `GET /support/impersonations` · `/admin/impersonations` · `/impersonations` | Support / Super-admin / propriétaire | Journal des interventions |
| 3 | `GET/POST /categories` · `POST /site_products` · `GET/PATCH /site_products/{id}` · `/products`, `/suppliers`, `/customers` | vendeur (lecture ; création d'un client, plafond 0) / gérant (écriture) | Catégories communes (slug unique, réutilisation) ; produit générique + fiche du site (`dp_site_product`) avec prix, stock et seuil du site. Un produit introuvable est créé avec sa catégorie en une opération ; doublon du site = 409. Prix d'achat, stock et traces invisibles au vendeur et au magasinier. `q`, `category`, `updated[after]`, `version` |
| 4 | `GET /site_products` · `GET /stock_movements` (gérant et plus) · `POST /breakages` · `GET /customers/{id}/entries` | vendeur / magasinier / gérant | Journaux en ajout seul ; stock par site dans la fiche catalogue ; ni quantités ni journal de stock pour le magasinier et le caissier |
| 5 | `POST /sales` · `POST /sales/{id}/cancel` · `POST /payments` · `GET /sales` | vendeur / gérant | Montants recalculés par le serveur ; filtres `number`, `customer`, `seller`, `paymentMethod`, `status`, `occurredAt` ; caissier limité à ses ventes. Caissier sans caisse : 422 ; gérant sans caisse : vente hors caisse |
| 5 | `/cash_sessions` · `GET /cash_sessions/current` · `POST …/{id}/close` · `POST …/{id}/validate` · `GET /cash-report?session=` | vendeur / gérant | Un vendeur ne voit que sa caisse ; ouverture obligatoire avant vente, sauf gérant et plus ; vente hors ligne d'un caissier : ouverture automatique + alerte |
| 5 | `GET /sales/{id}/ticket.pdf` · `/cash_sessions/{id}/report.pdf` | vendeur | PDF |
| 6 | `POST /sync` `{device?, operations:[{id, type, payload, occurredAt}]}` · `GET /sync_operations` | tous / gérant | Une transaction par opération, idempotent |
| 7 | `/purchase_receipts` · `POST /purchase_receipts/{id}/validate` · `/purchase_receipts/{id}/delivery-note.pdf` · `POST /medias` | magasinier / gérant | Comptage à l'aveugle pour le magasinier ; le gérant crée et valide en une requête (prix d'achat et règlements inclus) ; filtres `number`, `supplier`, `status`, `occurredAt` |
| 7 bis | `/supplier_payments` · `/supplier_ledger_entries` | gérant | Compte fournisseur en ajout seul, solde par site, paiement plafonné au reste dû ; pas de caisse caissier |
| 8 | `/stock_counts` · `GET /stock_counts/{id}/preview` · `POST /stock_counts/{id}/validate` (motifs ou `recount`) · `POST /stock_counts/{id}/recount` · `/stock_counts/{id}/report.pdf` · `/stock_zones` | magasinier / gérant | Attendu à l'heure de chaque ligne, recomptage, zones (point 21) ; synchro `stock_count.recount` |
| 9 | `GET /customers/unpaid` · `POST /customers/{id}/crate-returns` · `POST /customers/{id}/reminders` | gérant / vendeur | |
| 10 | `GET /alerts` · `POST /alerts/{id}/read` | gérant | Envoi WhatsApp asynchrone ; en vue « Tous les sites », alertes de tous les sites |
| 11 | `GET /dashboard?date=&site=&company=` · `GET /reports/sales?period=day\|week\|month\|quarter&site=&company=&format=csv` | gérant / directeur / Super-admin | Site actif par défaut ; OWNER / DIRECTOR : `site=all` ou un site, et « Tous les sites » par défaut sans site actif (`bySite` = chiffres du jour par site) ; accueil du gérant (lot 9) : `stockValue`, `supplierDebt`, `toHandle` (achats et inventaires à valider, stocks bas, clients au-delà du plafond) ; rapports (lot 10) : `day` = aujourd'hui, `week` = 7 derniers jours, `month` = depuis le 1er du mois ; `chart` (tranches de 2 h, jours ou semaines), `receivables`, pertes avec inventaire, motif et validateur ; Super-admin : `company` obligatoire, lecture seule |
| 13 | `/admin/companies`, `/admin/sites`, `/admin/subscriptions`, `/admin/devices`, `/admin/sync`, `/admin/support_assignments`, `/countries`, `GET /audit_logs` | Super-admin / propriétaire | Abonnement **par compagnie** (`sitesAllowed` borne le nombre de sites) ; filtre d'isolation levé pour le Super-admin |

Types acceptés par `/sync` : `sale.create`, `payment.create`, `breakage.declare`, `receipt.count`, `purchase.create` (gérant : achat validé et réglé), `stock_count.count`, `cash.open`, `cash.close`, `customer.create`, `crate_return.create` (même charge que l'appel en ligne).

Contrat pour le frontend : `php bin/console api:openapi:export --output=../frontend/openapi.json` (à relancer après chaque changement de ressource).

## Format des erreurs

`application/problem+json` : `{status, title, detail}` ; validation (422) : `violations[] = {propertyPath, message}` (messages en français). Doublon ou version dépassée : 409. Droits : 403. Ressource d'un autre dépôt : 404.

## Commandes

| Commande | Rôle |
|---|---|
| `app:cron [tâche…] [--force]` | Exécute les tâches dues (table `dp_scheduled_task`) |
| `app:admin:create <nom> <prénom> <email> <téléphone> <mot de passe> [--support]` | Super-admin / compte Support (connexion sur `/admin/connexion`) |
| `app:stock:rebuild [--verifier]` | Recalcule stocks et soldes depuis les journaux |
| `app:alertes:envoyer` | Remet en file les alertes non envoyées (24 h) |
| `app:rapport:journalier [--maintenant]` | Rapport WhatsApp des dépôts dont l'heure est passée |
| `app:paiements:rapprocher` | Rapprochement mobile money (7 derniers jours) |
| `messenger:consume async` | Envoi des messages asynchrones (WhatsApp) |

## Tests

```bash
vendor/bin/phpunit            # recrée depotprodb_test (refuse toute base sans suffixe _test)
```

Suite fonctionnelle par lot (`tests/Functional/`) : authentification, isolation entre dépôts, impersonation, référentiel, stock, ventes et caisse, synchronisation, réception, inventaire, clients, alertes, rapports, mobile money, back-office. Jeu de données : `tests/Fixtures/TestData.php` (deux dépôts).

## Vérifications avant livraison

```bash
php bin/console cache:clear && php bin/console lint:container && php bin/console lint:yaml config
php bin/console doctrine:schema:validate
php bin/console doctrine:schema:update --dump-sql      # « Nothing to update »
vendor/bin/php-cs-fixer fix --dry-run
vendor/bin/phpunit
```

## Production

`APP_ENV=prod`, `APP_DEBUG=0`, clés JWT propres au serveur, `CORS_ALLOW_ORIGIN` = domaine de la PWA, migrations seules (`doctrine:migrations:migrate`), crontab `app:cron`, worker `messenger:consume async` (superviseur), documentation de l'API désactivée (`api_platform.enable_docs: false` en `prod`). Journaux : `var/log/` (`audit.log`, `whatsapp.log`, `sync.log`, rotation quotidienne).

Conformité : déclaration à l'APDP (données personnelles des clients et du personnel) ; conservation proposée — journal d'audit 1 an (`audit.log` : 365 fichiers), journaux d'envoi WhatsApp 90 jours.

## Structure

```
src/
├── ApiResource/      ressources calculées (tableau de bord, rapports, recherche support)
├── Command/          app:cron, app:admin:create, app:stock:rebuild, app:alertes:envoyer, …
├── Controller/       PDF et contenu des fichiers (binaire uniquement)
├── DataFixtures/     données de démonstration
├── Doctrine/         DepotFilter (isolation), RestrictionExtension (droits de lecture)
├── Dto/              entrées des opérations (VenteInput, SyncBatch, …)
├── Entity/           entités dp_* et ressources API Platform
├── Enum/             statuts et types (VARCHAR)
├── Handler/          traitements Messenger (alertes, rapport journalier)
├── Security/         UserProvider, voters
├── Serializer/       RoleContextBuilder (prix d'achat, quantités facturées : gérant)
├── Service/          règles métier (VenteService, CaisseService, StockService, SyncService, …)
├── State/            processeurs (écritures) et fournisseurs (lectures calculées)
└── Subscriber/       JWT, filtre de dépôt, garde d'impersonation, modules, erreurs
```
