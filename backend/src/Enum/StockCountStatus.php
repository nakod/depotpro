<?php

namespace App\Enum;

/**
 * Statut d'un inventaire.
 * Stocké en VARCHAR (pas d'ENUM natif).
 */
enum StockCountStatus: string
{
    case IN_PROGRESS = 'in_progress';
    case COUNTED = 'counted';
    case VALIDATED = 'validated';

    public function label(): string
    {
        return match ($this) {
            self::IN_PROGRESS => 'En cours',
            self::COUNTED => 'Compté',
            self::VALIDATED => 'Validé',
        };
    }
}
