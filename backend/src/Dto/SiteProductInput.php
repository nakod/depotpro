<?php

namespace App\Dto;

use App\Entity\Product;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Ajout d'un produit au catalogue d'un site (point 10) : produit générique
 * existant, ou produit introuvable créé en une seule opération.
 */
final class SiteProductInput
{
    #[Assert\Expression('this.product !== null or this.newProduct !== null', message: 'Choisissez un produit ou créez-en un.')]
    public ?Product $product = null;

    #[Assert\Valid]
    public ?NewProductInput $newProduct = null;

    #[Assert\PositiveOrZero(message: 'Le prix de vente doit être positif ou nul.')]
    public int $salePrice = 0;

    #[Assert\PositiveOrZero(message: "Le prix d'achat doit être positif ou nul.")]
    public int $purchasePrice = 0;

    #[Assert\PositiveOrZero]
    public int $alertThreshold = 0;

    #[Assert\Length(max: 120)]
    public ?string $customName = null;

    #[Assert\PositiveOrZero]
    public int $sortOrder = 0;

    public bool $active = true;
}

