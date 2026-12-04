<?php

namespace App\Enum;

/**
 * Statut d'une compagnie (dp_company). Stocké en VARCHAR (pas d'ENUM natif).
 */
enum CompanyStatus: string
{
    case ACTIVE = 'active';
    case SUSPENDED = 'suspended';

    public function label(): string
    {
        return match ($this) {
            self::ACTIVE => 'Active',
            self::SUSPENDED => 'Suspendue',
        };
    }
}
