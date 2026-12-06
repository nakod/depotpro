<?php

namespace App\Enum;

/**
 * Périmètre d'un inventaire : tous les produits actifs du site, ou une partie
 * (catégories ou sélection de produits).
 */
enum StockCountScope: string
{
    case FULL = 'full';
    case PARTIAL = 'partial';

    public function label(): string
    {
        return match ($this) {
            self::FULL => 'Complet',
            self::PARTIAL => 'Partiel',
        };
    }
}
