<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

/** Modification des réglages d'un produit du site (prix, seuil, actif…). */
final class SiteProductPatchInput
{
    #[Assert\PositiveOrZero]
    public ?int $salePrice = null;

    #[Assert\PositiveOrZero]
    public ?int $purchasePrice = null;

    #[Assert\PositiveOrZero]
    public ?int $alertThreshold = null;

    #[Assert\Length(max: 120)]
    public ?string $customName = null;

    #[Assert\PositiveOrZero]
    public ?int $sortOrder = null;

    public ?bool $active = null;

    /** Version connue de l'appareil (verrou optimiste). */
    public ?int $version = null;
}
