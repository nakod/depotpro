<?php

namespace App\Enum;

/**
 * Type d'alerte (../docs/schema-base-de-donnees.md §3.4).
 * Stocké en VARCHAR (pas d'ENUM natif).
 */
enum AlertType: string
{
    case LOW_STOCK = 'low_stock';
    case COUNT_DISCREPANCY = 'count_discrepancy';
    case RECEIPT_DISCREPANCY = 'receipt_discrepancy';
    case CASH_DISCREPANCY = 'cash_discrepancy';
    case CREDIT_LIMIT_EXCEEDED = 'credit_limit_exceeded';
    case OFF_HOURS = 'off_hours';
    case NEGATIVE_STOCK = 'negative_stock';
    case SUSPICIOUS_DEVICE_TIME = 'suspicious_device_time';
    case REJECTED_OPERATION = 'rejected_operation';
    case UNMATCHED_PAYMENT = 'unmatched_payment';
    case LATE_CUSTOMER = 'late_customer';
    case SALE_CANCELLATION = 'sale_cancellation';
    case DAILY_REPORT = 'daily_report';
    case CODE_REQUEST = 'code_request';
    case CASH_OFFLINE_SALE = 'cash_offline_sale';
    case STOCK_COUNT_CORRECTED = 'stock_count_corrected';
    case DUPLICATE_CUSTOMER = 'duplicate_customer';

    public function label(): string
    {
        return match ($this) {
            self::LOW_STOCK => 'Stock bas',
            self::COUNT_DISCREPANCY => 'Écart d\'inventaire',
            self::RECEIPT_DISCREPANCY => 'Écart de réception',
            self::CASH_DISCREPANCY => 'Écart de caisse',
            self::CREDIT_LIMIT_EXCEEDED => 'Plafond de crédit dépassé',
            self::OFF_HOURS => 'Activité hors horaires',
            self::NEGATIVE_STOCK => 'Stock négatif',
            self::SUSPICIOUS_DEVICE_TIME => 'Heure de l\'appareil suspecte',
            self::REJECTED_OPERATION => 'Opération rejetée',
            self::UNMATCHED_PAYMENT => 'Paiement mobile non rapproché',
            self::LATE_CUSTOMER => 'Retard client',
            self::SALE_CANCELLATION => 'Annulation de vente',
            self::DAILY_REPORT => 'Rapport journalier',
            self::CODE_REQUEST => 'Demande de nouveau code',
            self::CASH_OFFLINE_SALE => 'Vente hors ligne sans caisse',
            self::STOCK_COUNT_CORRECTED => 'Inventaire corrigé par une opération synchronisée',
            self::DUPLICATE_CUSTOMER => 'Client en double',
        };
    }
}
