<?php

namespace App\Dto;

use App\Entity\Product;
use App\Entity\SiteProduct;
use Symfony\Component\Validator\Constraints as Assert;

final class BreakageInput
{
    /** Identifiant choisi par l'appareil (hors ligne). */
    #[Assert\Uuid]
    public ?string $id = null;

    #[Assert\NotNull]
    public ?Product $product = null;

    public ?SiteProduct $siteProduct = null;

    /** Casiers pleins cassés. */
    #[Assert\PositiveOrZero]
    public int $fullCrates = 0;

    /** Casiers vides cassés / perdus. */
    #[Assert\PositiveOrZero]
    public int $emptyCrates = 0;

    #[Assert\NotBlank(message: 'Précisez le motif de la casse.')]
    #[Assert\Length(max: 255)]
    public ?string $reason = null;

    public ?\DateTimeImmutable $occurredAt = null;
}
