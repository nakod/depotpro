<?php

namespace App\Enum;

/**
 * Type de client.
 * Stocké en VARCHAR (pas d'ENUM natif).
 */
enum CustomerType: string
{
    case MAQUIS = 'maquis';
    case BAR = 'bar';
    case HOTEL = 'hotel';
    case REFRESHMENT_STAND = 'refreshment_stand';
    case SHOP = 'shop';
    case EVENTS = 'events';
    case INDIVIDUAL = 'individual';
    case OTHER = 'other';

    public function label(): string
    {
        return match ($this) {
            self::MAQUIS => 'Maquis',
            self::BAR => 'Bar',
            self::HOTEL => 'Hôtel',
            self::REFRESHMENT_STAND => 'Buvette',
            self::SHOP => 'Boutique',
            self::EVENTS => 'Événementiel',
            self::INDIVIDUAL => 'Particulier',
            self::OTHER => 'Autre',
        };
    }
}
