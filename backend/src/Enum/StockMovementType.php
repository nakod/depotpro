<?php

namespace App\Enum;

/**
 * Type de mouvement du journal de stock.
 * Stocké en VARCHAR (pas d'ENUM natif).
 */
enum StockMovementType: string
{
    case SALE = 'sale';
    case RECEIPT = 'receipt';
    case CUSTOMER_RETURN = 'customer_return';
    case SUPPLIER_RETURN = 'supplier_return';
    case BREAKAGE = 'breakage';
    case STOCK_COUNT = 'stock_count';
    case STOCK_COUNT_CORRECTION = 'stock_count_correction';
    case CANCELLATION = 'cancellation';
    case OPENING = 'opening';

    public function label(): string
    {
        return match ($this) {
            self::SALE => 'Vente',
            self::RECEIPT => 'Réception',
            self::CUSTOMER_RETURN => 'Retour client',
            self::SUPPLIER_RETURN => 'Retour fournisseur',
            self::BREAKAGE => 'Casse',
            self::STOCK_COUNT => 'Inventaire',
            self::STOCK_COUNT_CORRECTION => 'Correction d\'inventaire',
            self::CANCELLATION => 'Annulation',
            self::OPENING => 'Stock initial',
        };
    }
}
