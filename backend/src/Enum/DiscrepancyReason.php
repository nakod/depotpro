<?php

namespace App\Enum;

/**
 * Motif d'un écart d'inventaire ou de réception.
 * Stocké en VARCHAR (pas d'ENUM natif).
 */
enum DiscrepancyReason: string
{
    case BREAKAGE = 'breakage';
    case LOSS_THEFT = 'loss_theft';
    case INPUT_ERROR = 'input_error';
    case GIFT = 'gift';
    case UNEXPLAINED = 'unexplained';

    public function label(): string
    {
        return match ($this) {
            self::BREAKAGE => 'Casse',
            self::LOSS_THEFT => 'Perte / vol',
            self::INPUT_ERROR => 'Erreur de saisie',
            self::GIFT => 'Dégustation / offert',
            self::UNEXPLAINED => 'Non justifié',
        };
    }
}
