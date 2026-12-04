<?php

namespace App\Enum;

/**
 * Statut d'une vente (jamais supprimée).
 * Stocké en VARCHAR (pas d'ENUM natif).
 */
enum SaleStatus: string
{
    case VALID = 'valid';
    case CANCELLED = 'cancelled';

    public function label(): string
    {
        return match ($this) {
            self::VALID => 'Validée',
            self::CANCELLED => 'Annulée',
        };
    }
}
