<?php

namespace App\Dto;

use App\Enum\PaymentMethod;
use Symfony\Component\Validator\Constraints as Assert;

/** Règlement d'un achat (gérant) : une ligne par mode. */
final class PurchaseReceiptPaymentInput
{
    #[Assert\NotNull]
    public ?PaymentMethod $mode = null;

    #[Assert\Positive]
    public int $amount = 0;

    #[Assert\Length(max: 100)]
    public ?string $externalReference = null;
}
