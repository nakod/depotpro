<?php

namespace App\Enum;

/**
 * Gravité d'une alerte.
 * Stocké en VARCHAR (pas d'ENUM natif).
 */
enum AlertSeverity: string
{
    case INFO = 'info';
    case WARNING = 'warning';
    case CRITICAL = 'critical';

    public function label(): string
    {
        return match ($this) {
            self::INFO => 'Information',
            self::WARNING => 'Attention',
            self::CRITICAL => 'Critique',
        };
    }
}
