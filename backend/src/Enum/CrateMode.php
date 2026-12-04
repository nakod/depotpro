<?php

namespace App\Enum;

/**
 * Traitement des casiers consignés non rapportés par le client.
 * Stocké en VARCHAR (pas d'ENUM natif).
 */
enum CrateMode: string
{
    case PAY_DEPOSIT = 'pay_deposit';
    case ON_ACCOUNT = 'on_account';

    public function label(): string
    {
        return match ($this) {
            self::PAY_DEPOSIT => 'Payer la consigne',
            self::ON_ACCOUNT => 'Au compte du client',
        };
    }
}
