<?php

namespace App\Enum;

/**
 * Statut d'un abonnement.
 * Stocké en VARCHAR (pas d'ENUM natif).
 */
enum SubscriptionStatus: string
{
    case TRIAL = 'trial';
    case ACTIVE = 'active';
    case SUSPENDED = 'suspended';

    public function label(): string
    {
        return match ($this) {
            self::TRIAL => 'Essai',
            self::ACTIVE => 'Actif',
            self::SUSPENDED => 'Suspendu',
        };
    }
}
