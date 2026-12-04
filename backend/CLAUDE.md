# DépôtPro API — notes pour l'assistant

- Symfony 7.4 + API Platform 5 ; tables `dp_*` ; entités dans `src/Entity` (ressources en attributs).
- Code, tables, colonnes, routes d'API et valeurs d'enum en anglais (dépôt = `Site`) ; textes affichés en français. Une seule migration initiale (`migrations/`).
- Règles métier : `src/Service/*Service.php` (une seule porte d'écriture par journal : `StockService`, `CustomerLedgerService`). Les processeurs API et la synchro (`SyncService`) délèguent à ces services : ne jamais dupliquer une règle.
- Isolation : `SiteFilter` (SQL) + `RestrictionExtension` (droits de lecture) ; `SiteContext` donne le compte, la compagnie et le site actifs, l'appareil. Sans site actif, un OWNER / DIRECTOR lit tous les sites de sa compagnie (`SiteFilter::TOUS_LES_SITES`) ; les écritures de site passent par `requireDepot()`.
- Transferts entre sites : reportés, ne pas les implémenter sans demande.
- Toute écriture API est transactionnelle (`TransactionalProcessor`), sauf `/sync` (une transaction par opération).
- Documenter toute nouvelle règle dans `REGLES-METIERS.md`, toute ressource dans `README.md`, et réexporter `../frontend/openapi.json`.
- WSL + WAMP : PHP Windows (`/mnt/c/wamp64/bin/php/php8.5.12/php.exe`), MySQL 9.1 sur 3306 (root sans mot de passe).
- Tests : `vendor/bin/phpunit` (base `depotprodb_test` recréée ; cache `var/cache/test` supprimé au lancement).
