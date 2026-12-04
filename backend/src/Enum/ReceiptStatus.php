<?php

namespace App\Enum;

/**
 * Statut d'une réception fournisseur.
 * Stocké en VARCHAR (pas d'ENUM natif).
 */
enum ReceiptStatus: string
{
    case DRAFT = 'draft';
    case COUNTED = 'counted';
    case VALIDATED = 'validated';

    public function label(): string
    {
        return match ($this) {
            self::DRAFT => 'Brouillon',
            self::COUNTED => 'Comptée',
            self::VALIDATED => 'Validée',
        };
    }
}
