<?php

namespace App\Dto;

use App\Enum\PaymentMethod;
use Symfony\Component\Validator\Constraints as Assert;

final class SalePaymentInput
{
    #[Assert\NotNull]
    public ?PaymentMethod $mode = null;

    #[Assert\PositiveOrZero]
    public ?int $amount = null;

    public ?string $externalReference = null;
}
