<?php

namespace App\Enum;

/**
 * Statut d'une session de caisse.
 * Stocké en VARCHAR (pas d'ENUM natif).
 */
enum CashSessionStatus: string
{
    case OPEN = 'open';
    case CLOSED = 'closed';
    case VALIDATED = 'validated';

    public function label(): string
    {
        return match ($this) {
            self::OPEN => 'Ouverte',
            self::CLOSED => 'Fermée',
            self::VALIDATED => 'Validée',
        };
    }
}
