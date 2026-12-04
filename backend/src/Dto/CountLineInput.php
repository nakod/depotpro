<?php

namespace App\Dto;

use App\Entity\Product;
use Symfony\Component\Validator\Constraints as Assert;

final class CountLineInput
{
    #[Assert\NotNull]
    public ?Product $product = null;

    /** Réception : casiers reçus comptés ; inventaire : pleins comptés. */
    #[Assert\NotNull]
    #[Assert\PositiveOrZero]
    public ?int $quantity = null;

    /** Inventaire : vides comptés (null pour un produit non consigné). */
    #[Assert\PositiveOrZero]
    public ?int $emptyCrates = null;
}
