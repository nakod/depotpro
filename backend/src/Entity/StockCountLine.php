<?php

namespace App\Entity;

use App\Enum\DiscrepancyReason;
use ApiPlatform\Metadata\ApiProperty;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;

#[ORM\Table(name: 'dp_stock_count_line')]
#[ORM\Entity]
class StockCountLine extends BaseEntity
{
    #[ORM\ManyToOne(targetEntity: StockCount::class, inversedBy: 'lines')]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private ?StockCount $stockCount = null;

    #[ORM\ManyToOne(targetEntity: SiteProduct::class)]
    #[ORM\JoinColumn(nullable: false)]
    #[Groups(['stock_count:read'])]
    private ?SiteProduct $siteProduct = null;

    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['stock_count:read'])]
    private int $countedFull = 0;

    #[ORM\Column(type: Types::INTEGER, nullable: true)]
    #[Groups(['stock_count:read'])]
    private ?int $countedEmpty = null;

    /** Photographiés par le serveur à la validation (jamais avant en mode aveugle). */
    #[ORM\Column(type: Types::INTEGER, nullable: true)]
    #[Groups(['stock_count:manager'])]
    private ?int $expectedFull = null;

    #[ORM\Column(type: Types::INTEGER, nullable: true)]
    #[Groups(['stock_count:manager'])]
    private ?int $expectedEmpty = null;

    #[ORM\Column(type: Types::INTEGER, nullable: true)]
    #[Groups(['stock_count:manager'])]
    private ?int $discrepancyFull = null;

    #[ORM\Column(type: Types::INTEGER, nullable: true)]
    #[Groups(['stock_count:manager'])]
    private ?int $discrepancyEmpty = null;

    /** Écart pleins × prix d'achat + écart vides × consigne. */
    #[ORM\Column(type: Types::INTEGER, nullable: true)]
    #[Groups(['stock_count:manager'])]
    private ?int $discrepancyValue = null;

    #[ORM\Column(type: Types::STRING, length: 20, nullable: true, enumType: DiscrepancyReason::class)]
    #[Groups(['stock_count:read'])]
    private ?DiscrepancyReason $reason = null;

    public function __construct(SiteProduct $siteProduct, int $countedFull, ?int $countedEmpty)
    {
        parent::__construct();
        $this->siteProduct = $siteProduct;
        $this->countedFull = $countedFull;
        $this->countedEmpty = $countedEmpty;
    }

    public function getStockCount(): ?StockCount
    {
        return $this->stockCount;
    }

    public function setStockCount(?StockCount $stockCount): static
    {
        $this->stockCount = $stockCount;

        return $this;
    }

    public function getSiteProduct(): ?SiteProduct
    {
        return $this->siteProduct;
    }

    #[ApiProperty(readableLink: false)]
    #[Groups(['stock_count:read'])]
    public function getProduct(): ?Product
    {
        return $this->siteProduct?->getProduct();
    }

    #[Groups(['stock_count:read'])]
    public function getProductName(): ?string
    {
        return $this->siteProduct?->getName();
    }

    public function getCountedFull(): int
    {
        return $this->countedFull;
    }

    public function getCountedEmpty(): ?int
    {
        return $this->countedEmpty;
    }

    public function getExpectedFull(): ?int
    {
        return $this->expectedFull;
    }

    public function getExpectedEmpty(): ?int
    {
        return $this->expectedEmpty;
    }

    public function getDiscrepancyFull(): ?int
    {
        return $this->discrepancyFull;
    }

    public function getDiscrepancyEmpty(): ?int
    {
        return $this->discrepancyEmpty;
    }

    public function getDiscrepancyValue(): ?int
    {
        return $this->discrepancyValue;
    }

    public function getReason(): ?DiscrepancyReason
    {
        return $this->reason;
    }

    public function setReason(?DiscrepancyReason $reason): static
    {
        $this->reason = $reason;

        return $this;
    }

    public function snapshot(int $expectedFull, int $expectedEmpty, int $purchasePrice, int $deposit): void
    {
        $this->expectedFull = $expectedFull;
        $this->expectedEmpty = $expectedEmpty;
        $this->discrepancyFull = $this->countedFull - $expectedFull;
        $this->discrepancyEmpty = null === $this->countedEmpty ? 0 : $this->countedEmpty - $expectedEmpty;
        $this->discrepancyValue = $this->discrepancyFull * $purchasePrice + $this->discrepancyEmpty * $deposit;
    }

    public function hasDiscrepancy(): bool
    {
        return 0 !== $this->discrepancyFull || 0 !== $this->discrepancyEmpty;
    }
}
