<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

final class StockCountInput
{
    #[Assert\Uuid]
    public ?string $id = null;

    public bool $blind = true;

    public ?string $comment = null;

    /** @var CountLineInput[] */
    #[Assert\Count(min: 1, minMessage: 'Aucun produit compté.')]
    #[Assert\Valid]
    public array $lines = [];

    public ?\DateTimeImmutable $occurredAt = null;
}
