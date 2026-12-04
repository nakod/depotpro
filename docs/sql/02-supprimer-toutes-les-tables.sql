-- =============================================================================
-- DépôtPro — SUPPRIMER TOUTES LES TABLES
-- =============================================================================
-- Supprime toutes les tables dp_* de la base, y compris la table des versions
-- de migration (dp_doctrine_migration_versions). La base elle-même est gardée,
-- vide.
--
-- ⚠  IRRÉVERSIBLE : données ET structure sont perdues. Faites une sauvegarde :
--      mysqldump -uroot depotprodb > sauvegarde-depotprodb.sql
--
-- Exécution (choisir la base !) :
--      mysql -uroot depotprodb < 02-supprimer-toutes-les-tables.sql
--
-- Pour recréer le schéma ensuite (dossier backend/) :
--      php bin/console doctrine:migrations:migrate --no-interaction
--      php bin/console app:admin:create "Nom" "Prénom" email@exemple.com +22990000001 "MotDePasse"
-- =============================================================================

SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS `dp_alert`;
DROP TABLE IF EXISTS `dp_audit_log`;
DROP TABLE IF EXISTS `dp_cash_session`;
DROP TABLE IF EXISTS `dp_country`;
DROP TABLE IF EXISTS `dp_customer`;
DROP TABLE IF EXISTS `dp_customer_ledger_entry`;
DROP TABLE IF EXISTS `dp_device`;
DROP TABLE IF EXISTS `dp_impersonation_session`;
DROP TABLE IF EXISTS `dp_media_object`;
DROP TABLE IF EXISTS `dp_membership`;
DROP TABLE IF EXISTS `dp_messenger_messages`;
DROP TABLE IF EXISTS `dp_payment`;
DROP TABLE IF EXISTS `dp_product`;
DROP TABLE IF EXISTS `dp_product_price`;
DROP TABLE IF EXISTS `dp_purchase_receipt`;
DROP TABLE IF EXISTS `dp_purchase_receipt_line`;
DROP TABLE IF EXISTS `dp_refresh_token`;
DROP TABLE IF EXISTS `dp_sale`;
DROP TABLE IF EXISTS `dp_sale_line`;
DROP TABLE IF EXISTS `dp_scheduled_task`;
DROP TABLE IF EXISTS `dp_sequence`;
DROP TABLE IF EXISTS `dp_site`;
DROP TABLE IF EXISTS `dp_stock`;
DROP TABLE IF EXISTS `dp_stock_count`;
DROP TABLE IF EXISTS `dp_stock_count_line`;
DROP TABLE IF EXISTS `dp_stock_movement`;
DROP TABLE IF EXISTS `dp_subscription`;
DROP TABLE IF EXISTS `dp_supplier`;
DROP TABLE IF EXISTS `dp_support_assignment`;
DROP TABLE IF EXISTS `dp_sync_operation`;
DROP TABLE IF EXISTS `dp_user`;
DROP TABLE IF EXISTS `dp_doctrine_migration_versions`;

SET FOREIGN_KEY_CHECKS = 1;

-- Contrôle : la liste doit être vide.
SELECT table_name
FROM information_schema.tables
WHERE table_schema = DATABASE() AND table_name LIKE 'dp\_%';
