<?php

namespace App\Enum;

/**
 * Statut d'un dépôt (suspendu par le Super-admin).
 * Stocké en VARCHAR (pas d'ENUM natif).
 */
enum SiteStatus: string
{
    case ACTIVE = 'active';
    case SUSPENDED = 'suspended';

    public function label(): string
    {
        return match ($this) {
            self::ACTIVE => 'Actif',
            self::SUSPENDED => 'Suspendu',
        };
    }
}
