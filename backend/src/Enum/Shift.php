<?php

namespace App\Enum;

/**
 * Équipe de travail.
 * Stocké en VARCHAR (pas d'ENUM natif).
 */
enum Shift: string
{
    case DAY = 'day';
    case EVENING = 'evening';

    public function label(): string
    {
        return match ($this) {
            self::DAY => 'Équipe jour',
            self::EVENING => 'Équipe soir',
        };
    }
}
