<?php

namespace App\Enum;

/**
 * Statut d'un rattachement à un dépôt.
 * Stocké en VARCHAR (pas d'ENUM natif).
 */
enum MembershipStatus: string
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
