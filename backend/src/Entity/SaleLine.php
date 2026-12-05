<?php

namespace App\Entity;

use ApiPlatform\Metadata\ApiProperty;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;

/**
 * Ligne d'un ticket. Prix de vente et prix d'achat FIGÉS au moment de la
 * vente : le ticket et la marge restent justes si le prix change ensuite.
 */
#[ORM\Table(name: 'dp_sale_line')]
#[ORM\Entity]
class SaleLine extends BaseEntity
{
    #[ORM\ManyToOne(targetEntity: Sale::class, inversedBy: 'lines')]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private ?Sale $sale = null;

    #[ORM\ManyToOne(targetEntity: SiteProduct::class)]
    #[ORM\JoinColumn(nullable: false)]
    #[Groups(['sale:read'])]
    private ?SiteProduct $siteProduct = null;

    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['sale:read'])]
    private int $quantity = 0;

    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['sale:read'])]
    private int $unitPrice = 0;

    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['price:purchase'])]
    private int $unitPurchasePrice = 0;

    /** Vides de ce produit rapportés par le client. */
    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['sale:read'])]
    private int $returnedEmpty = 0;

    public function __construct(SiteProduct $siteProduct, int $quantity, int $unitPrice, int $unitPurchasePrice)
    {
        parent::__construct();
        $this->siteProduct = $siteProduct;
        $this->quantity = $quantity;
        $this->unitPrice = $unitPrice;
        $this->unitPurchasePrice = $unitPurchasePrice;
    }

    public function getSale(): ?Sale
    {
        return $this->sale;
    }

    public function setSale(?Sale $sale): static
    {
        $this->sale = $sale;

        return $this;
    }

    public function getSiteProduct(): ?SiteProduct
    {
        return $this->siteProduct;
    }

    /** Produit générique, pour les anciens écrans et les exports. */
    #[ApiProperty(readableLink: false)]
    #[Groups(['sale:read'])]
    public function getProduct(): ?Product
    {
        return $this->siteProduct?->getProduct();
    }

    #[Groups(['sale:read'])]
    public function getProductName(): ?string
    {
        return $this->siteProduct?->getName();
    }

    public function getQuantity(): int
    {
        return $this->quantity;
    }

    public function getUnitPrice(): int
    {
        return $this->unitPrice;
    }

    public function getUnitPurchasePrice(): int
    {
        return $this->unitPurchasePrice;
    }

    #[Groups(['sale:read'])]
    public function getAmount(): int
    {
        return $this->quantity * $this->unitPrice;
    }

    #[Groups(['price:purchase'])]
    public function getMargin(): int
    {
        return $this->quantity * ($this->unitPrice - $this->unitPurchasePrice);
    }

    public function getReturnedEmpty(): int
    {
        return $this->returnedEmpty;
    }

    public function setReturnedEmpty(int $returnedEmpty): static
    {
        $this->returnedEmpty = $returnedEmpty;

        return $this;
    }
}
