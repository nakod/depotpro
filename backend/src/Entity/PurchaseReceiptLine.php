<?php

namespace App\Entity;

use ApiPlatform\Metadata\ApiProperty;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;

#[ORM\Table(name: 'dp_purchase_receipt_line')]
#[ORM\Entity]
class PurchaseReceiptLine extends BaseEntity
{
    #[ORM\ManyToOne(targetEntity: PurchaseReceipt::class, inversedBy: 'lines')]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private ?PurchaseReceipt $receipt = null;

    #[ORM\ManyToOne(targetEntity: SiteProduct::class)]
    #[ORM\JoinColumn(nullable: false)]
    #[Groups(['receipt:read'])]
    private ?SiteProduct $siteProduct = null;

    /** Saisie à l'aveugle par le magasinier. */
    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['receipt:read'])]
    private int $countedQuantity = 0;

    /** Lue sur la facture (gérant, à la validation) : jamais montrée au magasinier. */
    #[ORM\Column(type: Types::INTEGER, nullable: true)]
    #[Groups(['receipt:manager'])]
    private ?int $invoicedQuantity = null;

    /** Comptée − facturée (calculé par le serveur). */
    #[ORM\Column(type: Types::INTEGER, nullable: true)]
    #[Groups(['receipt:manager'])]
    private ?int $discrepancy = null;

    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['receipt:manager'])]
    private int $unitPurchasePrice = 0;

    public function __construct(SiteProduct $siteProduct, int $countedQuantity, ?int $unitPurchasePrice = null)
    {
        parent::__construct();
        $this->siteProduct = $siteProduct;
        $this->countedQuantity = $countedQuantity;
        $this->unitPurchasePrice = $unitPurchasePrice ?? 0;
    }

    public function getReceipt(): ?PurchaseReceipt
    {
        return $this->receipt;
    }

    public function setReceipt(?PurchaseReceipt $receipt): static
    {
        $this->receipt = $receipt;

        return $this;
    }

    public function getSiteProduct(): ?SiteProduct
    {
        return $this->siteProduct;
    }

    #[ApiProperty(readableLink: false)]
    #[Groups(['receipt:read'])]
    public function getProduct(): ?Product
    {
        return $this->siteProduct?->getProduct();
    }

    #[Groups(['receipt:read'])]
    public function getProductName(): ?string
    {
        return $this->siteProduct?->getName();
    }

    public function getCountedQuantity(): int
    {
        return $this->countedQuantity;
    }

    public function getInvoicedQuantity(): ?int
    {
        return $this->invoicedQuantity;
    }

    public function getDiscrepancy(): ?int
    {
        return $this->discrepancy;
    }

    public function getUnitPurchasePrice(): int
    {
        return $this->unitPurchasePrice;
    }

    public function setInvoicing(int $invoicedQuantity, int $unitPurchasePrice): void
    {
        $this->invoicedQuantity = $invoicedQuantity;
        $this->discrepancy = $this->countedQuantity - $invoicedQuantity;
        $this->unitPurchasePrice = $unitPurchasePrice;
    }
}
