<?php

namespace App\Enum;

/**
 * Statut d'un paiement (ajout seul, annulation tracée).
 * Stocké en VARCHAR (pas d'ENUM natif).
 */
enum PaymentStatus: string
{
    case VALID = 'valid';
    case CANCELLED = 'cancelled';

    public function label(): string
    {
        return match ($this) {
            self::VALID => 'Validé',
            self::CANCELLED => 'Annulé',
        };
    }
}
