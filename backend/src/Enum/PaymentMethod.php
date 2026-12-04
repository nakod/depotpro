<?php

namespace App\Enum;

/**
 * Mode de paiement.
 * Stocké en VARCHAR (pas d'ENUM natif).
 */
enum PaymentMethod: string
{
    case CASH = 'cash';
    case MTN_MOMO = 'mtn_momo';
    case MOOV_MONEY = 'moov_money';
    case CREDIT = 'credit';
    case BANK_TRANSFER = 'bank_transfer';

    public function label(): string
    {
        return match ($this) {
            self::CASH => 'Espèces',
            self::MTN_MOMO => 'MTN MoMo',
            self::MOOV_MONEY => 'Moov Money',
            self::CREDIT => 'Crédit',
            self::BANK_TRANSFER => 'Virement',
        };
    }

    public function isMobileMoney(): bool
    {
        return self::MTN_MOMO === $this || self::MOOV_MONEY === $this;
    }
}
