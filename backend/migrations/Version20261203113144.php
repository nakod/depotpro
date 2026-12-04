<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;
use Symfony\Component\Uid\Uuid;

/**
 * Schéma initial de DépôtPro (tables et colonnes en anglais, préfixe dp_),
 * plus les pays de référence. Modèle multi-compagnies / multi-sites :
 * compagnie au-dessus du site, rattachements à deux niveaux (dp_membership),
 * abonnement par compagnie, référentiel (produits, fournisseurs, clients) au
 * niveau compagnie, prix par site.
 */
final class Version20261203113144 extends AbstractMigration
{
    /** Valeurs figées ici pour que la migration rejoue toujours à l'identique. */
    private const COUNTRIES = [
        ['BJ', 'Bénin', '229', [8, 10], '01 97 00 00 00', 'XOF', 1],
        ['TG', 'Togo', '228', [8], '90 00 00 00', 'XOF', 2],
        ['CI', "Côte d'Ivoire", '225', [10], '07 00 00 00 00', 'XOF', 3],
        ['BF', 'Burkina Faso', '226', [8], '70 00 00 00', 'XOF', 4],
        ['NE', 'Niger', '227', [8], '90 00 00 00', 'XOF', 5],
        ['ML', 'Mali', '223', [8], '70 00 00 00', 'XOF', 6],
        ['SN', 'Sénégal', '221', [9], '77 000 00 00', 'XOF', 7],
        ['GN', 'Guinée', '224', [9], '620 00 00 00', 'GNF', 8],
        ['NG', 'Nigeria', '234', [10], '803 000 0000', 'NGN', 9],
        ['GH', 'Ghana', '233', [9], '24 000 0000', 'GHS', 10],
        ['CM', 'Cameroun', '237', [9], '6 70 00 00 00', 'XAF', 11],
        ['FR', 'France', '33', [9], '6 12 34 56 78', 'EUR', 20],
    ];

    public function getDescription(): string
    {
        return 'Schéma initial (anglais, multi-compagnies) et pays de référence';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE dp_alert (id BINARY(16) NOT NULL, created DATETIME NOT NULL, updated DATETIME NOT NULL, type VARCHAR(40) NOT NULL, severity VARCHAR(20) NOT NULL, message LONGTEXT NOT NULL, source_type VARCHAR(30) DEFAULT NULL, source_id VARCHAR(36) DEFAULT NULL, occurred_at DATETIME NOT NULL, whatsapp_sent_at DATETIME DEFAULT NULL, read_at DATETIME DEFAULT NULL, site_id BINARY(16) NOT NULL, INDEX IDX_ALERT_SITE (site_id, occurred_at), INDEX IDX_F1ECAAFDF6BD1646 (site_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        $this->addSql('CREATE TABLE dp_audit_log (id BINARY(16) NOT NULL, created DATETIME NOT NULL, updated DATETIME NOT NULL, user_id BINARY(16) DEFAULT NULL, user_name VARCHAR(200) DEFAULT NULL, impersonator_id BINARY(16) DEFAULT NULL, impersonator_name VARCHAR(200) DEFAULT NULL, action VARCHAR(50) NOT NULL, resource VARCHAR(60) DEFAULT NULL, resource_id VARCHAR(36) DEFAULT NULL, old_values JSON DEFAULT NULL, new_values JSON DEFAULT NULL, ip VARCHAR(45) DEFAULT NULL, occurred_at DATETIME NOT NULL, site_id BINARY(16) DEFAULT NULL, INDEX IDX_AUDIT_RESOURCE (resource, resource_id), INDEX IDX_F654CA75F6BD1646 (site_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        $this->addSql('CREATE TABLE dp_cash_session (id BINARY(16) NOT NULL, created DATETIME NOT NULL, updated DATETIME NOT NULL, opened_at DATETIME NOT NULL, closed_at DATETIME DEFAULT NULL, opening_float INT NOT NULL, expected_cash INT NOT NULL, expected_mtn INT NOT NULL, expected_moov INT NOT NULL, expected_transfer INT NOT NULL, total_credit INT NOT NULL, counted_cash INT DEFAULT NULL, discrepancy INT DEFAULT NULL, justification LONGTEXT DEFAULT NULL, status VARCHAR(20) NOT NULL, occurred_at DATETIME NOT NULL, received_at DATETIME NOT NULL, closed_by_id BINARY(16) DEFAULT NULL, validated_by_id BINARY(16) DEFAULT NULL, user_id BINARY(16) DEFAULT NULL, device_id BINARY(16) DEFAULT NULL, impersonator_id BINARY(16) DEFAULT NULL, site_id BINARY(16) NOT NULL, INDEX IDX_CASH_STATUS (site_id, status), INDEX IDX_2E797381E1FA7797 (closed_by_id), INDEX IDX_2E797381C69DE5E5 (validated_by_id), INDEX IDX_2E797381A76ED395 (user_id), INDEX IDX_2E79738194A4C7D4 (device_id), INDEX IDX_2E797381D1107CFF (impersonator_id), INDEX IDX_2E797381F6BD1646 (site_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        $this->addSql('CREATE TABLE dp_company (id BINARY(16) NOT NULL, created DATETIME NOT NULL, updated DATETIME NOT NULL, name VARCHAR(150) NOT NULL, legal_id VARCHAR(30) DEFAULT NULL, trade_register VARCHAR(50) DEFAULT NULL, currency VARCHAR(3) DEFAULT NULL, logo VARCHAR(255) DEFAULT NULL, phone VARCHAR(25) DEFAULT NULL, email VARCHAR(180) DEFAULT NULL, address VARCHAR(255) DEFAULT NULL, status VARCHAR(20) NOT NULL, country_id BINARY(16) DEFAULT NULL, INDEX IDX_95F038F2F92F3E70 (country_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        $this->addSql('CREATE TABLE dp_country (id BINARY(16) NOT NULL, created DATETIME NOT NULL, updated DATETIME NOT NULL, iso VARCHAR(2) NOT NULL, name VARCHAR(100) NOT NULL, dial_code VARCHAR(4) NOT NULL, lengths JSON NOT NULL, example VARCHAR(30) DEFAULT NULL, currency VARCHAR(3) NOT NULL, active TINYINT NOT NULL, sort_order SMALLINT NOT NULL, UNIQUE INDEX UNIQ_COUNTRY_ISO (iso), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        $this->addSql('CREATE TABLE dp_customer (id BINARY(16) NOT NULL, created DATETIME NOT NULL, updated DATETIME NOT NULL, name VARCHAR(150) NOT NULL, type VARCHAR(20) NOT NULL, district VARCHAR(100) DEFAULT NULL, phone VARCHAR(25) DEFAULT NULL, credit_limit INT NOT NULL, money_balance INT NOT NULL, crate_balance INT NOT NULL, oldest_debt_at DATE DEFAULT NULL, version INT DEFAULT 1 NOT NULL, deleted_at DATETIME DEFAULT NULL, company_id BINARY(16) NOT NULL, INDEX IDX_CUSTOMER_UPDATED (updated), INDEX IDX_34330E09979B1AD6 (company_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        $this->addSql('CREATE TABLE dp_customer_ledger_entry (id BINARY(16) NOT NULL, created DATETIME NOT NULL, updated DATETIME NOT NULL, type VARCHAR(30) NOT NULL, amount INT NOT NULL, crates INT NOT NULL, source_type VARCHAR(30) DEFAULT NULL, source_id VARCHAR(36) DEFAULT NULL, label VARCHAR(255) DEFAULT NULL, occurred_at DATETIME NOT NULL, received_at DATETIME NOT NULL, customer_id BINARY(16) NOT NULL, user_id BINARY(16) DEFAULT NULL, device_id BINARY(16) DEFAULT NULL, impersonator_id BINARY(16) DEFAULT NULL, site_id BINARY(16) NOT NULL, INDEX IDX_LEDGER_CUSTOMER (customer_id, occurred_at), INDEX IDX_80489E699395C3F3 (customer_id), INDEX IDX_80489E69A76ED395 (user_id), INDEX IDX_80489E6994A4C7D4 (device_id), INDEX IDX_80489E69D1107CFF (impersonator_id), INDEX IDX_80489E69F6BD1646 (site_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        $this->addSql('CREATE TABLE dp_device (id BINARY(16) NOT NULL, created DATETIME NOT NULL, updated DATETIME NOT NULL, label VARCHAR(100) NOT NULL, ticket_prefix VARCHAR(4) NOT NULL, last_ticket_counter INT NOT NULL, last_sync_at DATETIME DEFAULT NULL, active TINYINT NOT NULL, site_id BINARY(16) NOT NULL, UNIQUE INDEX UNIQ_DEVICE_PREFIX (site_id, ticket_prefix), INDEX IDX_26A6DBE5F6BD1646 (site_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        $this->addSql('CREATE TABLE dp_impersonation_session (id BINARY(16) NOT NULL, created DATETIME NOT NULL, updated DATETIME NOT NULL, impersonator_id BINARY(16) NOT NULL, impersonator_name VARCHAR(200) NOT NULL, target_id BINARY(16) NOT NULL, target_name VARCHAR(200) NOT NULL, target_role VARCHAR(30) NOT NULL, reason VARCHAR(255) NOT NULL, write_allowed TINYINT NOT NULL, starts_at DATETIME NOT NULL, expires_at DATETIME NOT NULL, ends_at DATETIME DEFAULT NULL, ip VARCHAR(45) DEFAULT NULL, user_agent VARCHAR(255) DEFAULT NULL, site_id BINARY(16) DEFAULT NULL, INDEX IDX_IMP_SITE (site_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        $this->addSql('CREATE TABLE dp_media_object (id BINARY(16) NOT NULL, created DATETIME NOT NULL, updated DATETIME NOT NULL, path VARCHAR(255) NOT NULL, mime_type VARCHAR(100) NOT NULL, size INT NOT NULL, original_name VARCHAR(255) DEFAULT NULL, site_id BINARY(16) NOT NULL, INDEX IDX_B405853BF6BD1646 (site_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        $this->addSql('CREATE TABLE dp_membership (id BINARY(16) NOT NULL, created DATETIME NOT NULL, updated DATETIME NOT NULL, role VARCHAR(20) NOT NULL, status VARCHAR(20) NOT NULL, user_id BINARY(16) NOT NULL, site_id BINARY(16) DEFAULT NULL, company_id BINARY(16) NOT NULL, UNIQUE INDEX UNIQ_MEMBERSHIP (user_id, company_id, site_id, role), INDEX IDX_6B47E4AFA76ED395 (user_id), INDEX IDX_6B47E4AFF6BD1646 (site_id), INDEX IDX_6B47E4AF979B1AD6 (company_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        $this->addSql('CREATE TABLE dp_payment (id BINARY(16) NOT NULL, created DATETIME NOT NULL, updated DATETIME NOT NULL, mode VARCHAR(20) NOT NULL, amount INT NOT NULL, external_reference VARCHAR(100) DEFAULT NULL, reconciled TINYINT NOT NULL, reconciled_at DATETIME DEFAULT NULL, status VARCHAR(20) NOT NULL, occurred_at DATETIME NOT NULL, received_at DATETIME NOT NULL, sale_id BINARY(16) DEFAULT NULL, customer_id BINARY(16) DEFAULT NULL, cash_session_id BINARY(16) DEFAULT NULL, user_id BINARY(16) DEFAULT NULL, device_id BINARY(16) DEFAULT NULL, impersonator_id BINARY(16) DEFAULT NULL, site_id BINARY(16) NOT NULL, INDEX IDX_PAYMENT_SESSION (cash_session_id), INDEX IDX_PAYMENT_REFERENCE (external_reference), INDEX IDX_B767B5B04A7E4868 (sale_id), INDEX IDX_B767B5B09395C3F3 (customer_id), INDEX IDX_B767B5B0A76ED395 (user_id), INDEX IDX_B767B5B094A4C7D4 (device_id), INDEX IDX_B767B5B0D1107CFF (impersonator_id), INDEX IDX_B767B5B0F6BD1646 (site_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        $this->addSql('CREATE TABLE dp_product (id BINARY(16) NOT NULL, created DATETIME NOT NULL, updated DATETIME NOT NULL, name VARCHAR(120) NOT NULL, format VARCHAR(80) DEFAULT NULL, category VARCHAR(20) NOT NULL, units_per_crate INT NOT NULL, deposit TINYINT NOT NULL, barcode VARCHAR(50) DEFAULT NULL, color VARCHAR(7) DEFAULT NULL, text_color VARCHAR(7) DEFAULT NULL, abbreviation VARCHAR(4) DEFAULT NULL, active TINYINT NOT NULL, version INT DEFAULT 1 NOT NULL, deleted_at DATETIME DEFAULT NULL, company_id BINARY(16) DEFAULT NULL, INDEX IDX_PRODUCT_UPDATED (updated), INDEX IDX_9053510979B1AD6 (company_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        $this->addSql('CREATE TABLE dp_product_price (id BINARY(16) NOT NULL, created DATETIME NOT NULL, updated DATETIME NOT NULL, purchase_price INT NOT NULL, sale_price INT NOT NULL, valid_from DATETIME NOT NULL, product_id BINARY(16) NOT NULL, entered_by_id BINARY(16) DEFAULT NULL, company_id BINARY(16) NOT NULL, site_id BINARY(16) DEFAULT NULL, INDEX IDX_PRICE_CURRENT (company_id, product_id, valid_from), INDEX IDX_12E830954584665A (product_id), INDEX IDX_12E83095C443EDD (entered_by_id), INDEX IDX_12E83095979B1AD6 (company_id), INDEX IDX_12E83095F6BD1646 (site_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        $this->addSql('CREATE TABLE dp_purchase_receipt (id BINARY(16) NOT NULL, created DATETIME NOT NULL, updated DATETIME NOT NULL, number VARCHAR(20) NOT NULL, delivery_note_number VARCHAR(50) DEFAULT NULL, order_number VARCHAR(50) DEFAULT NULL, invoice_number VARCHAR(50) DEFAULT NULL, truck_plate VARCHAR(20) DEFAULT NULL, returned_empty INT NOT NULL, deposit_amount INT NOT NULL, goods_amount INT NOT NULL, status VARCHAR(20) NOT NULL, comment LONGTEXT DEFAULT NULL, validated_at DATETIME DEFAULT NULL, occurred_at DATETIME NOT NULL, received_at DATETIME NOT NULL, supplier_id BINARY(16) DEFAULT NULL, document_id BINARY(16) DEFAULT NULL, validated_by_id BINARY(16) DEFAULT NULL, user_id BINARY(16) DEFAULT NULL, device_id BINARY(16) DEFAULT NULL, impersonator_id BINARY(16) DEFAULT NULL, site_id BINARY(16) NOT NULL, INDEX IDX_B9E932CC2ADD6D8C (supplier_id), INDEX IDX_B9E932CCC33F7837 (document_id), INDEX IDX_B9E932CCC69DE5E5 (validated_by_id), INDEX IDX_B9E932CCA76ED395 (user_id), INDEX IDX_B9E932CC94A4C7D4 (device_id), INDEX IDX_B9E932CCD1107CFF (impersonator_id), INDEX IDX_B9E932CCF6BD1646 (site_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        $this->addSql('CREATE TABLE dp_purchase_receipt_line (id BINARY(16) NOT NULL, created DATETIME NOT NULL, updated DATETIME NOT NULL, counted_quantity INT NOT NULL, invoiced_quantity INT DEFAULT NULL, discrepancy INT DEFAULT NULL, unit_purchase_price INT NOT NULL, receipt_id BINARY(16) NOT NULL, product_id BINARY(16) NOT NULL, INDEX IDX_69C20FC32B5CA896 (receipt_id), INDEX IDX_69C20FC34584665A (product_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        $this->addSql('CREATE TABLE dp_refresh_token (id INT UNSIGNED AUTO_INCREMENT NOT NULL, refresh_token VARCHAR(128) NOT NULL, username VARCHAR(180) NOT NULL, valid DATETIME NOT NULL, UNIQUE INDEX UNIQ_BE334885C74F2195 (refresh_token), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        $this->addSql('CREATE TABLE dp_sale (id BINARY(16) NOT NULL, created DATETIME NOT NULL, updated DATETIME NOT NULL, number VARCHAR(20) NOT NULL, subtotal INT NOT NULL, deposited_crates INT NOT NULL, returned_empty INT NOT NULL, crate_mode VARCHAR(20) NOT NULL, deposit_amount INT NOT NULL, total INT NOT NULL, status VARCHAR(20) NOT NULL, cancelled_at DATETIME DEFAULT NULL, cancellation_reason VARCHAR(255) DEFAULT NULL, override_reason VARCHAR(255) DEFAULT NULL, occurred_at DATETIME NOT NULL, received_at DATETIME NOT NULL, cash_session_id BINARY(16) DEFAULT NULL, customer_id BINARY(16) DEFAULT NULL, cancelled_by_id BINARY(16) DEFAULT NULL, user_id BINARY(16) DEFAULT NULL, device_id BINARY(16) DEFAULT NULL, impersonator_id BINARY(16) DEFAULT NULL, site_id BINARY(16) NOT NULL, INDEX IDX_SALE_OCCURRED (site_id, occurred_at), UNIQUE INDEX UNIQ_SALE_NUMBER (site_id, number), INDEX IDX_97FBFD4AD5D1E5D5 (cash_session_id), INDEX IDX_97FBFD4A9395C3F3 (customer_id), INDEX IDX_97FBFD4A187B2D12 (cancelled_by_id), INDEX IDX_97FBFD4AA76ED395 (user_id), INDEX IDX_97FBFD4A94A4C7D4 (device_id), INDEX IDX_97FBFD4AD1107CFF (impersonator_id), INDEX IDX_97FBFD4AF6BD1646 (site_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        $this->addSql('CREATE TABLE dp_sale_line (id BINARY(16) NOT NULL, created DATETIME NOT NULL, updated DATETIME NOT NULL, quantity INT NOT NULL, unit_price INT NOT NULL, unit_purchase_price INT NOT NULL, returned_empty INT NOT NULL, sale_id BINARY(16) NOT NULL, product_id BINARY(16) NOT NULL, INDEX IDX_6DEFCA934A7E4868 (sale_id), INDEX IDX_6DEFCA934584665A (product_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        $this->addSql('CREATE TABLE dp_scheduled_task (id BINARY(16) NOT NULL, created DATETIME NOT NULL, updated DATETIME NOT NULL, name VARCHAR(60) NOT NULL, command VARCHAR(120) NOT NULL, expression VARCHAR(60) NOT NULL, active TINYINT NOT NULL, last_run_at DATETIME DEFAULT NULL, last_code INT DEFAULT NULL, last_outflow_at LONGTEXT DEFAULT NULL, UNIQUE INDEX UNIQ_TASK_NAME (name), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        $this->addSql('CREATE TABLE dp_sequence (id BINARY(16) NOT NULL, created DATETIME NOT NULL, updated DATETIME NOT NULL, name VARCHAR(40) NOT NULL, value INT NOT NULL, site_id BINARY(16) NOT NULL, UNIQUE INDEX UNIQ_SEQUENCE (site_id, name), INDEX IDX_E78C572BF6BD1646 (site_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        $this->addSql('CREATE TABLE dp_site (id BINARY(16) NOT NULL, created DATETIME NOT NULL, updated DATETIME NOT NULL, name VARCHAR(150) NOT NULL, city VARCHAR(100) DEFAULT NULL, address VARCHAR(255) DEFAULT NULL, phone VARCHAR(25) DEFAULT NULL, crate_deposit INT NOT NULL, return_delay_days INT NOT NULL, shift_hours JSON NOT NULL, alert_preferences JSON NOT NULL, status VARCHAR(20) NOT NULL, company_id BINARY(16) NOT NULL, country_id BINARY(16) DEFAULT NULL, INDEX IDX_1BF334AB979B1AD6 (company_id), INDEX IDX_1BF334ABF92F3E70 (country_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        $this->addSql('CREATE TABLE dp_stock (id BINARY(16) NOT NULL, created DATETIME NOT NULL, updated DATETIME NOT NULL, full_crates INT NOT NULL, empty_crates INT NOT NULL, alert_threshold INT NOT NULL, product_id BINARY(16) NOT NULL, site_id BINARY(16) NOT NULL, UNIQUE INDEX UNIQ_STOCK (site_id, product_id), INDEX IDX_AD27BA5C4584665A (product_id), INDEX IDX_AD27BA5CF6BD1646 (site_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        $this->addSql('CREATE TABLE dp_stock_count (id BINARY(16) NOT NULL, created DATETIME NOT NULL, updated DATETIME NOT NULL, number VARCHAR(20) NOT NULL, blind TINYINT NOT NULL, status VARCHAR(20) NOT NULL, validated_at DATETIME DEFAULT NULL, comment LONGTEXT DEFAULT NULL, occurred_at DATETIME NOT NULL, received_at DATETIME NOT NULL, validated_by_id BINARY(16) DEFAULT NULL, user_id BINARY(16) DEFAULT NULL, device_id BINARY(16) DEFAULT NULL, impersonator_id BINARY(16) DEFAULT NULL, site_id BINARY(16) NOT NULL, INDEX IDX_C29F2973C69DE5E5 (validated_by_id), INDEX IDX_C29F2973A76ED395 (user_id), INDEX IDX_C29F297394A4C7D4 (device_id), INDEX IDX_C29F2973D1107CFF (impersonator_id), INDEX IDX_C29F2973F6BD1646 (site_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        $this->addSql('CREATE TABLE dp_stock_count_line (id BINARY(16) NOT NULL, created DATETIME NOT NULL, updated DATETIME NOT NULL, counted_full INT NOT NULL, counted_empty INT DEFAULT NULL, expected_full INT DEFAULT NULL, expected_empty INT DEFAULT NULL, discrepancy_full INT DEFAULT NULL, discrepancy_empty INT DEFAULT NULL, discrepancy_value INT DEFAULT NULL, reason VARCHAR(20) DEFAULT NULL, stock_count_id BINARY(16) NOT NULL, product_id BINARY(16) NOT NULL, INDEX IDX_E0FAF4479CE6EC8 (stock_count_id), INDEX IDX_E0FAF4474584665A (product_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        $this->addSql('CREATE TABLE dp_stock_movement (id BINARY(16) NOT NULL, created DATETIME NOT NULL, updated DATETIME NOT NULL, type VARCHAR(30) NOT NULL, delta_full INT NOT NULL, delta_empty INT NOT NULL, source_type VARCHAR(30) DEFAULT NULL, source_id VARCHAR(36) DEFAULT NULL, label VARCHAR(255) DEFAULT NULL, video_url VARCHAR(255) DEFAULT NULL, occurred_at DATETIME NOT NULL, received_at DATETIME NOT NULL, product_id BINARY(16) NOT NULL, user_id BINARY(16) DEFAULT NULL, device_id BINARY(16) DEFAULT NULL, impersonator_id BINARY(16) DEFAULT NULL, site_id BINARY(16) NOT NULL, INDEX IDX_MVT_PRODUCT (site_id, product_id), INDEX IDX_MVT_SOURCE (source_type, source_id), INDEX IDX_MVT_OCCURRED (occurred_at), INDEX IDX_A6D5ADB84584665A (product_id), INDEX IDX_A6D5ADB8A76ED395 (user_id), INDEX IDX_A6D5ADB894A4C7D4 (device_id), INDEX IDX_A6D5ADB8D1107CFF (impersonator_id), INDEX IDX_A6D5ADB8F6BD1646 (site_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        $this->addSql('CREATE TABLE dp_subscription (id BINARY(16) NOT NULL, created DATETIME NOT NULL, updated DATETIME NOT NULL, sites_allowed INT NOT NULL, plan VARCHAR(20) NOT NULL, modules JSON DEFAULT NULL, starts_at DATE NOT NULL, ends_at DATE DEFAULT NULL, status VARCHAR(20) NOT NULL, company_id BINARY(16) NOT NULL, INDEX IDX_317D0DA979B1AD6 (company_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        $this->addSql('CREATE TABLE dp_supplier (id BINARY(16) NOT NULL, created DATETIME NOT NULL, updated DATETIME NOT NULL, name VARCHAR(150) NOT NULL, phone VARCHAR(25) DEFAULT NULL, delivery_days VARCHAR(100) DEFAULT NULL, version INT DEFAULT 1 NOT NULL, deleted_at DATETIME DEFAULT NULL, company_id BINARY(16) NOT NULL, INDEX IDX_2E20EC7E979B1AD6 (company_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        $this->addSql('CREATE TABLE dp_support_assignment (id BINARY(16) NOT NULL, created DATETIME NOT NULL, updated DATETIME NOT NULL, user_id BINARY(16) NOT NULL, site_id BINARY(16) NOT NULL, UNIQUE INDEX UNIQ_SUPPORT_SITE (user_id, site_id), INDEX IDX_97A9FC18A76ED395 (user_id), INDEX IDX_97A9FC18F6BD1646 (site_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        $this->addSql('CREATE TABLE dp_sync_operation (id BINARY(16) NOT NULL, created DATETIME NOT NULL, updated DATETIME NOT NULL, type VARCHAR(40) NOT NULL, payload JSON NOT NULL, status VARCHAR(20) NOT NULL, message LONGTEXT DEFAULT NULL, resource_id VARCHAR(36) DEFAULT NULL, occurred_at DATETIME DEFAULT NULL, received_at DATETIME NOT NULL, processed_at DATETIME DEFAULT NULL, device_id BINARY(16) DEFAULT NULL, user_id BINARY(16) DEFAULT NULL, site_id BINARY(16) NOT NULL, INDEX IDX_SYNC_DEVICE (device_id, status), INDEX IDX_D8D8D51194A4C7D4 (device_id), INDEX IDX_D8D8D511A76ED395 (user_id), INDEX IDX_D8D8D511F6BD1646 (site_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        $this->addSql('CREATE TABLE dp_user (id BINARY(16) NOT NULL, created DATETIME NOT NULL, updated DATETIME NOT NULL, name VARCHAR(100) NOT NULL, first_name VARCHAR(100) DEFAULT NULL, phone VARCHAR(25) DEFAULT NULL, email VARCHAR(180) DEFAULT NULL, password VARCHAR(255) DEFAULT NULL, pin_hash VARCHAR(255) DEFAULT NULL, roles JSON NOT NULL, platform TINYINT NOT NULL, shift VARCHAR(10) DEFAULT NULL, active TINYINT NOT NULL, must_change_password TINYINT NOT NULL, last_login_at DATETIME DEFAULT NULL, code_requested_at DATETIME DEFAULT NULL, UNIQUE INDEX UNIQ_USER_PHONE (phone), UNIQUE INDEX UNIQ_USER_EMAIL (email), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        $this->addSql('CREATE TABLE dp_messenger_messages (id BIGINT AUTO_INCREMENT NOT NULL, body LONGTEXT NOT NULL, headers LONGTEXT NOT NULL, queue_name VARCHAR(190) NOT NULL, created_at DATETIME NOT NULL, available_at DATETIME NOT NULL, delivered_at DATETIME DEFAULT NULL, INDEX IDX_F0322A60FB7336F0E3BD61CE16BA31DBBF396750 (queue_name, available_at, delivered_at, id), PRIMARY KEY (id))');
        $this->addSql('ALTER TABLE dp_alert ADD CONSTRAINT FK_F1ECAAFDF6BD1646 FOREIGN KEY (site_id) REFERENCES dp_site (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE dp_audit_log ADD CONSTRAINT FK_F654CA75F6BD1646 FOREIGN KEY (site_id) REFERENCES dp_site (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE dp_cash_session ADD CONSTRAINT FK_2E797381E1FA7797 FOREIGN KEY (closed_by_id) REFERENCES dp_user (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE dp_cash_session ADD CONSTRAINT FK_2E797381C69DE5E5 FOREIGN KEY (validated_by_id) REFERENCES dp_user (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE dp_cash_session ADD CONSTRAINT FK_2E797381A76ED395 FOREIGN KEY (user_id) REFERENCES dp_user (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE dp_cash_session ADD CONSTRAINT FK_2E79738194A4C7D4 FOREIGN KEY (device_id) REFERENCES dp_device (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE dp_cash_session ADD CONSTRAINT FK_2E797381D1107CFF FOREIGN KEY (impersonator_id) REFERENCES dp_user (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE dp_cash_session ADD CONSTRAINT FK_2E797381F6BD1646 FOREIGN KEY (site_id) REFERENCES dp_site (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE dp_company ADD CONSTRAINT FK_95F038F2F92F3E70 FOREIGN KEY (country_id) REFERENCES dp_country (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE dp_customer ADD CONSTRAINT FK_34330E09979B1AD6 FOREIGN KEY (company_id) REFERENCES dp_company (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE dp_customer_ledger_entry ADD CONSTRAINT FK_80489E699395C3F3 FOREIGN KEY (customer_id) REFERENCES dp_customer (id)');
        $this->addSql('ALTER TABLE dp_customer_ledger_entry ADD CONSTRAINT FK_80489E69A76ED395 FOREIGN KEY (user_id) REFERENCES dp_user (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE dp_customer_ledger_entry ADD CONSTRAINT FK_80489E6994A4C7D4 FOREIGN KEY (device_id) REFERENCES dp_device (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE dp_customer_ledger_entry ADD CONSTRAINT FK_80489E69D1107CFF FOREIGN KEY (impersonator_id) REFERENCES dp_user (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE dp_customer_ledger_entry ADD CONSTRAINT FK_80489E69F6BD1646 FOREIGN KEY (site_id) REFERENCES dp_site (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE dp_device ADD CONSTRAINT FK_26A6DBE5F6BD1646 FOREIGN KEY (site_id) REFERENCES dp_site (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE dp_impersonation_session ADD CONSTRAINT FK_2D1D540CF6BD1646 FOREIGN KEY (site_id) REFERENCES dp_site (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE dp_media_object ADD CONSTRAINT FK_B405853BF6BD1646 FOREIGN KEY (site_id) REFERENCES dp_site (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE dp_membership ADD CONSTRAINT FK_6B47E4AFA76ED395 FOREIGN KEY (user_id) REFERENCES dp_user (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE dp_membership ADD CONSTRAINT FK_6B47E4AFF6BD1646 FOREIGN KEY (site_id) REFERENCES dp_site (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE dp_membership ADD CONSTRAINT FK_6B47E4AF979B1AD6 FOREIGN KEY (company_id) REFERENCES dp_company (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE dp_payment ADD CONSTRAINT FK_B767B5B04A7E4868 FOREIGN KEY (sale_id) REFERENCES dp_sale (id)');
        $this->addSql('ALTER TABLE dp_payment ADD CONSTRAINT FK_B767B5B09395C3F3 FOREIGN KEY (customer_id) REFERENCES dp_customer (id)');
        $this->addSql('ALTER TABLE dp_payment ADD CONSTRAINT FK_B767B5B0D5D1E5D5 FOREIGN KEY (cash_session_id) REFERENCES dp_cash_session (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE dp_payment ADD CONSTRAINT FK_B767B5B0A76ED395 FOREIGN KEY (user_id) REFERENCES dp_user (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE dp_payment ADD CONSTRAINT FK_B767B5B094A4C7D4 FOREIGN KEY (device_id) REFERENCES dp_device (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE dp_payment ADD CONSTRAINT FK_B767B5B0D1107CFF FOREIGN KEY (impersonator_id) REFERENCES dp_user (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE dp_payment ADD CONSTRAINT FK_B767B5B0F6BD1646 FOREIGN KEY (site_id) REFERENCES dp_site (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE dp_product ADD CONSTRAINT FK_9053510979B1AD6 FOREIGN KEY (company_id) REFERENCES dp_company (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE dp_product_price ADD CONSTRAINT FK_12E830954584665A FOREIGN KEY (product_id) REFERENCES dp_product (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE dp_product_price ADD CONSTRAINT FK_12E83095C443EDD FOREIGN KEY (entered_by_id) REFERENCES dp_user (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE dp_product_price ADD CONSTRAINT FK_12E83095979B1AD6 FOREIGN KEY (company_id) REFERENCES dp_company (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE dp_product_price ADD CONSTRAINT FK_12E83095F6BD1646 FOREIGN KEY (site_id) REFERENCES dp_site (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE dp_purchase_receipt ADD CONSTRAINT FK_B9E932CC2ADD6D8C FOREIGN KEY (supplier_id) REFERENCES dp_supplier (id)');
        $this->addSql('ALTER TABLE dp_purchase_receipt ADD CONSTRAINT FK_B9E932CCC33F7837 FOREIGN KEY (document_id) REFERENCES dp_media_object (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE dp_purchase_receipt ADD CONSTRAINT FK_B9E932CCC69DE5E5 FOREIGN KEY (validated_by_id) REFERENCES dp_user (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE dp_purchase_receipt ADD CONSTRAINT FK_B9E932CCA76ED395 FOREIGN KEY (user_id) REFERENCES dp_user (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE dp_purchase_receipt ADD CONSTRAINT FK_B9E932CC94A4C7D4 FOREIGN KEY (device_id) REFERENCES dp_device (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE dp_purchase_receipt ADD CONSTRAINT FK_B9E932CCD1107CFF FOREIGN KEY (impersonator_id) REFERENCES dp_user (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE dp_purchase_receipt ADD CONSTRAINT FK_B9E932CCF6BD1646 FOREIGN KEY (site_id) REFERENCES dp_site (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE dp_purchase_receipt_line ADD CONSTRAINT FK_69C20FC32B5CA896 FOREIGN KEY (receipt_id) REFERENCES dp_purchase_receipt (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE dp_purchase_receipt_line ADD CONSTRAINT FK_69C20FC34584665A FOREIGN KEY (product_id) REFERENCES dp_product (id)');
        $this->addSql('ALTER TABLE dp_sale ADD CONSTRAINT FK_97FBFD4AD5D1E5D5 FOREIGN KEY (cash_session_id) REFERENCES dp_cash_session (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE dp_sale ADD CONSTRAINT FK_97FBFD4A9395C3F3 FOREIGN KEY (customer_id) REFERENCES dp_customer (id)');
        $this->addSql('ALTER TABLE dp_sale ADD CONSTRAINT FK_97FBFD4A187B2D12 FOREIGN KEY (cancelled_by_id) REFERENCES dp_user (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE dp_sale ADD CONSTRAINT FK_97FBFD4AA76ED395 FOREIGN KEY (user_id) REFERENCES dp_user (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE dp_sale ADD CONSTRAINT FK_97FBFD4A94A4C7D4 FOREIGN KEY (device_id) REFERENCES dp_device (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE dp_sale ADD CONSTRAINT FK_97FBFD4AD1107CFF FOREIGN KEY (impersonator_id) REFERENCES dp_user (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE dp_sale ADD CONSTRAINT FK_97FBFD4AF6BD1646 FOREIGN KEY (site_id) REFERENCES dp_site (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE dp_sale_line ADD CONSTRAINT FK_6DEFCA934A7E4868 FOREIGN KEY (sale_id) REFERENCES dp_sale (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE dp_sale_line ADD CONSTRAINT FK_6DEFCA934584665A FOREIGN KEY (product_id) REFERENCES dp_product (id)');
        $this->addSql('ALTER TABLE dp_sequence ADD CONSTRAINT FK_E78C572BF6BD1646 FOREIGN KEY (site_id) REFERENCES dp_site (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE dp_site ADD CONSTRAINT FK_1BF334AB979B1AD6 FOREIGN KEY (company_id) REFERENCES dp_company (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE dp_site ADD CONSTRAINT FK_1BF334ABF92F3E70 FOREIGN KEY (country_id) REFERENCES dp_country (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE dp_stock ADD CONSTRAINT FK_AD27BA5C4584665A FOREIGN KEY (product_id) REFERENCES dp_product (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE dp_stock ADD CONSTRAINT FK_AD27BA5CF6BD1646 FOREIGN KEY (site_id) REFERENCES dp_site (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE dp_stock_count ADD CONSTRAINT FK_C29F2973C69DE5E5 FOREIGN KEY (validated_by_id) REFERENCES dp_user (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE dp_stock_count ADD CONSTRAINT FK_C29F2973A76ED395 FOREIGN KEY (user_id) REFERENCES dp_user (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE dp_stock_count ADD CONSTRAINT FK_C29F297394A4C7D4 FOREIGN KEY (device_id) REFERENCES dp_device (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE dp_stock_count ADD CONSTRAINT FK_C29F2973D1107CFF FOREIGN KEY (impersonator_id) REFERENCES dp_user (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE dp_stock_count ADD CONSTRAINT FK_C29F2973F6BD1646 FOREIGN KEY (site_id) REFERENCES dp_site (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE dp_stock_count_line ADD CONSTRAINT FK_E0FAF4479CE6EC8 FOREIGN KEY (stock_count_id) REFERENCES dp_stock_count (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE dp_stock_count_line ADD CONSTRAINT FK_E0FAF4474584665A FOREIGN KEY (product_id) REFERENCES dp_product (id)');
        $this->addSql('ALTER TABLE dp_stock_movement ADD CONSTRAINT FK_A6D5ADB84584665A FOREIGN KEY (product_id) REFERENCES dp_product (id)');
        $this->addSql('ALTER TABLE dp_stock_movement ADD CONSTRAINT FK_A6D5ADB8A76ED395 FOREIGN KEY (user_id) REFERENCES dp_user (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE dp_stock_movement ADD CONSTRAINT FK_A6D5ADB894A4C7D4 FOREIGN KEY (device_id) REFERENCES dp_device (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE dp_stock_movement ADD CONSTRAINT FK_A6D5ADB8D1107CFF FOREIGN KEY (impersonator_id) REFERENCES dp_user (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE dp_stock_movement ADD CONSTRAINT FK_A6D5ADB8F6BD1646 FOREIGN KEY (site_id) REFERENCES dp_site (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE dp_subscription ADD CONSTRAINT FK_317D0DA979B1AD6 FOREIGN KEY (company_id) REFERENCES dp_company (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE dp_supplier ADD CONSTRAINT FK_2E20EC7E979B1AD6 FOREIGN KEY (company_id) REFERENCES dp_company (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE dp_support_assignment ADD CONSTRAINT FK_97A9FC18A76ED395 FOREIGN KEY (user_id) REFERENCES dp_user (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE dp_support_assignment ADD CONSTRAINT FK_97A9FC18F6BD1646 FOREIGN KEY (site_id) REFERENCES dp_site (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE dp_sync_operation ADD CONSTRAINT FK_D8D8D51194A4C7D4 FOREIGN KEY (device_id) REFERENCES dp_device (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE dp_sync_operation ADD CONSTRAINT FK_D8D8D511A76ED395 FOREIGN KEY (user_id) REFERENCES dp_user (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE dp_sync_operation ADD CONSTRAINT FK_D8D8D511F6BD1646 FOREIGN KEY (site_id) REFERENCES dp_site (id) ON DELETE CASCADE');

        $now = (new \DateTimeImmutable())->format('Y-m-d H:i:s');
        foreach (self::COUNTRIES as [$iso, $name, $dialCode, $lengths, $example, $currency, $sortOrder]) {
            $this->addSql(
                'INSERT INTO dp_country (id, created, updated, iso, name, dial_code, lengths, example, currency, active, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)',
                [Uuid::v7()->toBinary(), $now, $now, $iso, $name, $dialCode, json_encode($lengths), $example, $currency, $sortOrder],
            );
        }
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE dp_alert DROP FOREIGN KEY FK_F1ECAAFDF6BD1646');
        $this->addSql('ALTER TABLE dp_audit_log DROP FOREIGN KEY FK_F654CA75F6BD1646');
        $this->addSql('ALTER TABLE dp_cash_session DROP FOREIGN KEY FK_2E797381E1FA7797');
        $this->addSql('ALTER TABLE dp_cash_session DROP FOREIGN KEY FK_2E797381C69DE5E5');
        $this->addSql('ALTER TABLE dp_cash_session DROP FOREIGN KEY FK_2E797381A76ED395');
        $this->addSql('ALTER TABLE dp_cash_session DROP FOREIGN KEY FK_2E79738194A4C7D4');
        $this->addSql('ALTER TABLE dp_cash_session DROP FOREIGN KEY FK_2E797381D1107CFF');
        $this->addSql('ALTER TABLE dp_cash_session DROP FOREIGN KEY FK_2E797381F6BD1646');
        $this->addSql('ALTER TABLE dp_company DROP FOREIGN KEY FK_95F038F2F92F3E70');
        $this->addSql('ALTER TABLE dp_customer DROP FOREIGN KEY FK_34330E09979B1AD6');
        $this->addSql('ALTER TABLE dp_customer_ledger_entry DROP FOREIGN KEY FK_80489E699395C3F3');
        $this->addSql('ALTER TABLE dp_customer_ledger_entry DROP FOREIGN KEY FK_80489E69A76ED395');
        $this->addSql('ALTER TABLE dp_customer_ledger_entry DROP FOREIGN KEY FK_80489E6994A4C7D4');
        $this->addSql('ALTER TABLE dp_customer_ledger_entry DROP FOREIGN KEY FK_80489E69D1107CFF');
        $this->addSql('ALTER TABLE dp_customer_ledger_entry DROP FOREIGN KEY FK_80489E69F6BD1646');
        $this->addSql('ALTER TABLE dp_device DROP FOREIGN KEY FK_26A6DBE5F6BD1646');
        $this->addSql('ALTER TABLE dp_impersonation_session DROP FOREIGN KEY FK_2D1D540CF6BD1646');
        $this->addSql('ALTER TABLE dp_media_object DROP FOREIGN KEY FK_B405853BF6BD1646');
        $this->addSql('ALTER TABLE dp_membership DROP FOREIGN KEY FK_6B47E4AFA76ED395');
        $this->addSql('ALTER TABLE dp_membership DROP FOREIGN KEY FK_6B47E4AFF6BD1646');
        $this->addSql('ALTER TABLE dp_membership DROP FOREIGN KEY FK_6B47E4AF979B1AD6');
        $this->addSql('ALTER TABLE dp_payment DROP FOREIGN KEY FK_B767B5B04A7E4868');
        $this->addSql('ALTER TABLE dp_payment DROP FOREIGN KEY FK_B767B5B09395C3F3');
        $this->addSql('ALTER TABLE dp_payment DROP FOREIGN KEY FK_B767B5B0D5D1E5D5');
        $this->addSql('ALTER TABLE dp_payment DROP FOREIGN KEY FK_B767B5B0A76ED395');
        $this->addSql('ALTER TABLE dp_payment DROP FOREIGN KEY FK_B767B5B094A4C7D4');
        $this->addSql('ALTER TABLE dp_payment DROP FOREIGN KEY FK_B767B5B0D1107CFF');
        $this->addSql('ALTER TABLE dp_payment DROP FOREIGN KEY FK_B767B5B0F6BD1646');
        $this->addSql('ALTER TABLE dp_product DROP FOREIGN KEY FK_9053510979B1AD6');
        $this->addSql('ALTER TABLE dp_product_price DROP FOREIGN KEY FK_12E830954584665A');
        $this->addSql('ALTER TABLE dp_product_price DROP FOREIGN KEY FK_12E83095C443EDD');
        $this->addSql('ALTER TABLE dp_product_price DROP FOREIGN KEY FK_12E83095979B1AD6');
        $this->addSql('ALTER TABLE dp_product_price DROP FOREIGN KEY FK_12E83095F6BD1646');
        $this->addSql('ALTER TABLE dp_purchase_receipt DROP FOREIGN KEY FK_B9E932CC2ADD6D8C');
        $this->addSql('ALTER TABLE dp_purchase_receipt DROP FOREIGN KEY FK_B9E932CCC33F7837');
        $this->addSql('ALTER TABLE dp_purchase_receipt DROP FOREIGN KEY FK_B9E932CCC69DE5E5');
        $this->addSql('ALTER TABLE dp_purchase_receipt DROP FOREIGN KEY FK_B9E932CCA76ED395');
        $this->addSql('ALTER TABLE dp_purchase_receipt DROP FOREIGN KEY FK_B9E932CC94A4C7D4');
        $this->addSql('ALTER TABLE dp_purchase_receipt DROP FOREIGN KEY FK_B9E932CCD1107CFF');
        $this->addSql('ALTER TABLE dp_purchase_receipt DROP FOREIGN KEY FK_B9E932CCF6BD1646');
        $this->addSql('ALTER TABLE dp_purchase_receipt_line DROP FOREIGN KEY FK_69C20FC32B5CA896');
        $this->addSql('ALTER TABLE dp_purchase_receipt_line DROP FOREIGN KEY FK_69C20FC34584665A');
        $this->addSql('ALTER TABLE dp_sale DROP FOREIGN KEY FK_97FBFD4AD5D1E5D5');
        $this->addSql('ALTER TABLE dp_sale DROP FOREIGN KEY FK_97FBFD4A9395C3F3');
        $this->addSql('ALTER TABLE dp_sale DROP FOREIGN KEY FK_97FBFD4A187B2D12');
        $this->addSql('ALTER TABLE dp_sale DROP FOREIGN KEY FK_97FBFD4AA76ED395');
        $this->addSql('ALTER TABLE dp_sale DROP FOREIGN KEY FK_97FBFD4A94A4C7D4');
        $this->addSql('ALTER TABLE dp_sale DROP FOREIGN KEY FK_97FBFD4AD1107CFF');
        $this->addSql('ALTER TABLE dp_sale DROP FOREIGN KEY FK_97FBFD4AF6BD1646');
        $this->addSql('ALTER TABLE dp_sale_line DROP FOREIGN KEY FK_6DEFCA934A7E4868');
        $this->addSql('ALTER TABLE dp_sale_line DROP FOREIGN KEY FK_6DEFCA934584665A');
        $this->addSql('ALTER TABLE dp_sequence DROP FOREIGN KEY FK_E78C572BF6BD1646');
        $this->addSql('ALTER TABLE dp_site DROP FOREIGN KEY FK_1BF334AB979B1AD6');
        $this->addSql('ALTER TABLE dp_site DROP FOREIGN KEY FK_1BF334ABF92F3E70');
        $this->addSql('ALTER TABLE dp_stock DROP FOREIGN KEY FK_AD27BA5C4584665A');
        $this->addSql('ALTER TABLE dp_stock DROP FOREIGN KEY FK_AD27BA5CF6BD1646');
        $this->addSql('ALTER TABLE dp_stock_count DROP FOREIGN KEY FK_C29F2973C69DE5E5');
        $this->addSql('ALTER TABLE dp_stock_count DROP FOREIGN KEY FK_C29F2973A76ED395');
        $this->addSql('ALTER TABLE dp_stock_count DROP FOREIGN KEY FK_C29F297394A4C7D4');
        $this->addSql('ALTER TABLE dp_stock_count DROP FOREIGN KEY FK_C29F2973D1107CFF');
        $this->addSql('ALTER TABLE dp_stock_count DROP FOREIGN KEY FK_C29F2973F6BD1646');
        $this->addSql('ALTER TABLE dp_stock_count_line DROP FOREIGN KEY FK_E0FAF4479CE6EC8');
        $this->addSql('ALTER TABLE dp_stock_count_line DROP FOREIGN KEY FK_E0FAF4474584665A');
        $this->addSql('ALTER TABLE dp_stock_movement DROP FOREIGN KEY FK_A6D5ADB84584665A');
        $this->addSql('ALTER TABLE dp_stock_movement DROP FOREIGN KEY FK_A6D5ADB8A76ED395');
        $this->addSql('ALTER TABLE dp_stock_movement DROP FOREIGN KEY FK_A6D5ADB894A4C7D4');
        $this->addSql('ALTER TABLE dp_stock_movement DROP FOREIGN KEY FK_A6D5ADB8D1107CFF');
        $this->addSql('ALTER TABLE dp_stock_movement DROP FOREIGN KEY FK_A6D5ADB8F6BD1646');
        $this->addSql('ALTER TABLE dp_subscription DROP FOREIGN KEY FK_317D0DA979B1AD6');
        $this->addSql('ALTER TABLE dp_supplier DROP FOREIGN KEY FK_2E20EC7E979B1AD6');
        $this->addSql('ALTER TABLE dp_support_assignment DROP FOREIGN KEY FK_97A9FC18A76ED395');
        $this->addSql('ALTER TABLE dp_support_assignment DROP FOREIGN KEY FK_97A9FC18F6BD1646');
        $this->addSql('ALTER TABLE dp_sync_operation DROP FOREIGN KEY FK_D8D8D51194A4C7D4');
        $this->addSql('ALTER TABLE dp_sync_operation DROP FOREIGN KEY FK_D8D8D511A76ED395');
        $this->addSql('ALTER TABLE dp_sync_operation DROP FOREIGN KEY FK_D8D8D511F6BD1646');
        $this->addSql('DROP TABLE dp_alert');
        $this->addSql('DROP TABLE dp_audit_log');
        $this->addSql('DROP TABLE dp_cash_session');
        $this->addSql('DROP TABLE dp_company');
        $this->addSql('DROP TABLE dp_country');
        $this->addSql('DROP TABLE dp_customer');
        $this->addSql('DROP TABLE dp_customer_ledger_entry');
        $this->addSql('DROP TABLE dp_device');
        $this->addSql('DROP TABLE dp_impersonation_session');
        $this->addSql('DROP TABLE dp_media_object');
        $this->addSql('DROP TABLE dp_membership');
        $this->addSql('DROP TABLE dp_payment');
        $this->addSql('DROP TABLE dp_product');
        $this->addSql('DROP TABLE dp_product_price');
        $this->addSql('DROP TABLE dp_purchase_receipt');
        $this->addSql('DROP TABLE dp_purchase_receipt_line');
        $this->addSql('DROP TABLE dp_refresh_token');
        $this->addSql('DROP TABLE dp_sale');
        $this->addSql('DROP TABLE dp_sale_line');
        $this->addSql('DROP TABLE dp_scheduled_task');
        $this->addSql('DROP TABLE dp_sequence');
        $this->addSql('DROP TABLE dp_site');
        $this->addSql('DROP TABLE dp_stock');
        $this->addSql('DROP TABLE dp_stock_count');
        $this->addSql('DROP TABLE dp_stock_count_line');
        $this->addSql('DROP TABLE dp_stock_movement');
        $this->addSql('DROP TABLE dp_subscription');
        $this->addSql('DROP TABLE dp_supplier');
        $this->addSql('DROP TABLE dp_support_assignment');
        $this->addSql('DROP TABLE dp_sync_operation');
        $this->addSql('DROP TABLE dp_user');
        $this->addSql('DROP TABLE dp_messenger_messages');
    }
}
