<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

final class CashOpenInput
{
    #[Assert\Uuid]
    public ?string $id = null;

    #[Assert\PositiveOrZero]
    public int $openingFloat = 0;

    public ?\DateTimeImmutable $occurredAt = null;
}
