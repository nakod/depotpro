<?php

namespace App\Enum;

/**
 * Résultat du traitement d'une opération reçue d'un appareil.
 * Stocké en VARCHAR (pas d'ENUM natif).
 */
enum SyncOperationStatus: string
{
    case APPLIED = 'applied';
    case REJECTED = 'rejected';
    case CONFLICT = 'conflict';

    public function label(): string
    {
        return match ($this) {
            self::APPLIED => 'Appliquée',
            self::REJECTED => 'Rejetée',
            self::CONFLICT => 'Conflit',
        };
    }
}
