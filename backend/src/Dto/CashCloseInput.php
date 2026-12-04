<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

final class CashCloseInput
{
    /** Espèces comptées par le vendeur. */
    #[Assert\NotNull]
    #[Assert\PositiveOrZero]
    public ?int $countedCash = null;

    #[Assert\Length(max: 2000)]
    public ?string $justification = null;

    public ?\DateTimeImmutable $occurredAt = null;
}
