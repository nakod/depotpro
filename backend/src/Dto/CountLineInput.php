<?php

namespace App\Dto;

use App\Entity\Product;
use Symfony\Component\Validator\Constraints as Assert;

final class CountLineInput
{
    #[Assert\Expression('this.product !== null or this.siteProduct !== null', message: 'Choisissez un produit.')]
    public ?Product $product = null;

    #[Assert\Length(max: 255)]
    public ?string $siteProduct = null;

    /** Réception : prix d'achat saisi par le gérant (facultatif). */
    #[Assert\PositiveOrZero]
    public ?int $purchasePrice = null;

    /** Réception : casiers reçus comptés ; inventaire : pleins comptés. */
    #[Assert\NotNull]
    #[Assert\PositiveOrZero]
    public ?int $quantity = null;

    /** Inventaire : vides comptés (null pour un produit non consigné). */
    #[Assert\PositiveOrZero]
    public ?int $emptyCrates = null;

    /** Inventaire : heure du comptage de la ligne sur l'appareil (à défaut, celle de l'inventaire). */
    public ?\DateTimeImmutable $countedAt = null;
}
