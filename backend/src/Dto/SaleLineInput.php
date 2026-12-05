<?php

namespace App\Dto;

use App\Entity\Product;
use Symfony\Component\Validator\Constraints as Assert;

final class SaleLineInput
{
    #[Assert\Expression('this.product !== null or this.siteProduct !== null', message: 'Choisissez un produit.')]
    public ?Product $product = null;

    /** IRI de la fiche du catalogue du site ; `product` reste accepté pour les anciens écrans. */
    #[Assert\Length(max: 255)]
    public ?string $siteProduct = null;

    #[Assert\Positive(message: 'La quantité doit être positive.')]
    public int $quantity = 0;

    /**
     * Prix affiché au client sur l'appareil (hors ligne) : gardé tel quel
     * (prix figé). En ligne, le prix courant du serveur s'applique.
     */
    #[Assert\PositiveOrZero]
    public ?int $unitPrice = null;

    /** Vides de ce produit rapportés (facultatif : sinon répartis automatiquement). */
    #[Assert\PositiveOrZero]
    public ?int $returnedEmpty = null;
}
