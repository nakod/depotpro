-- =============================================================================
-- DépôtPro — VIDER TOUTES LES DONNÉES
-- =============================================================================
-- Efface le contenu de toutes les tables dp_* (dépôts, comptes, ventes, stocks,
-- clients, caisses, alertes, journaux, jetons de session, file Messenger…).
-- Les TABLES sont conservées, ainsi que dp_doctrine_migration_versions : le
-- schéma reste à jour et les migrations ne seront pas rejouées.
-- Les pays de référence (dp_country) sont conservés : ils sont créés par la
-- migration initiale et servent à la saisie des téléphones.
--
-- ⚠  IRRÉVERSIBLE. Faites une sauvegarde avant :
--      mysqldump -uroot depotprodb > sauvegarde-depotprodb.sql
--
-- Exécution (choisir la base !) :
--      mysql -uroot depotprodb < 01-vider-toutes-les-donnees.sql
--
-- Ensuite, aucun compte n'existe plus. Recréer un Super-admin :
--      php bin/console app:admin:create "Nom" "Prénom" email@exemple.com +22990000001 "MotDePasse"
-- ou recharger les données de démonstration (développement uniquement) :
--      php bin/console doctrine:fixtures:load --no-interaction
-- =============================================================================

SET FOREIGN_KEY_CHECKS = 0;

TRUNCATE TABLE `dp_alert`;
TRUNCATE TABLE `dp_audit_log`;
TRUNCATE TABLE `dp_cash_session`;
TRUNCATE TABLE `dp_customer`;
TRUNCATE TABLE `dp_customer_ledger_entry`;
TRUNCATE TABLE `dp_device`;
TRUNCATE TABLE `dp_impersonation_session`;
TRUNCATE TABLE `dp_media_object`;
TRUNCATE TABLE `dp_membership`;
TRUNCATE TABLE `dp_messenger_messages`;
TRUNCATE TABLE `dp_payment`;
TRUNCATE TABLE `dp_product`;
TRUNCATE TABLE `dp_product_price`;
TRUNCATE TABLE `dp_purchase_receipt`;
TRUNCATE TABLE `dp_purchase_receipt_line`;
TRUNCATE TABLE `dp_refresh_token`;
TRUNCATE TABLE `dp_sale`;
TRUNCATE TABLE `dp_sale_line`;
TRUNCATE TABLE `dp_scheduled_task`;
TRUNCATE TABLE `dp_sequence`;
TRUNCATE TABLE `dp_site`;
TRUNCATE TABLE `dp_stock`;
TRUNCATE TABLE `dp_stock_count`;
TRUNCATE TABLE `dp_stock_count_line`;
TRUNCATE TABLE `dp_stock_movement`;
TRUNCATE TABLE `dp_subscription`;
TRUNCATE TABLE `dp_supplier`;
TRUNCATE TABLE `dp_support_assignment`;
TRUNCATE TABLE `dp_sync_operation`;
TRUNCATE TABLE `dp_user`;

SET FOREIGN_KEY_CHECKS = 1;

-- Contrôle : toutes les tables dp_* (hors migrations et pays) doivent afficher 0 ligne.
SELECT table_name, table_rows
FROM information_schema.tables
WHERE table_schema = DATABASE() AND table_name LIKE 'dp\_%'
ORDER BY table_name;
