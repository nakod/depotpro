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

    /** Heure du comptage de la ligne (appareil, bornée par le serveur) : l'attendu est celui de cette heure. */
    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    #[Groups(['stock_count:read'])]
    private \DateTimeImmutable $countedAt;

    /** Heure de l'appareil hors bornes : heure de réception retenue. */
    #[ORM\Column(type: Types::BOOLEAN)]
    #[Groups(['stock_count:read'])]
    private bool $clockCorrected = false;

    /** Renvoyée en recomptage par le validateur. */
    #[ORM\Column(type: Types::BOOLEAN)]
    #[Groups(['stock_count:read'])]
    private bool $recount = false;

    /** Premier chiffre, gardé après un recomptage (historique, gérant). */
    #[ORM\Column(type: Types::INTEGER, nullable: true)]
    #[Groups(['stock_count:manager'])]
    private ?int $firstCountFull = null;

    #[ORM\Column(type: Types::INTEGER, nullable: true)]
    #[Groups(['stock_count:manager'])]
    private ?int $firstCountEmpty = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE, nullable: true)]
    #[Groups(['stock_count:manager'])]
    private ?\DateTimeImmutable $firstCountedAt = null;

    /** Mouvements du produit enregistrés après l'heure du comptage (pleins), sans effet sur l'écart. */
    #[ORM\Column(type: Types::INTEGER, nullable: true)]
    #[Groups(['stock_count:manager'])]
    private ?int $sinceFull = null;

    /** Écart d'origine avant une correction par une opération synchronisée en retard. */
    #[ORM\Column(type: Types::INTEGER, nullable: true)]
    #[Groups(['stock_count:manager'])]
    private ?int $correctedFromFull = null;

    public function __construct(SiteProduct $siteProduct, int $countedFull, ?int $countedEmpty, ?\DateTimeImmutable $countedAt = null)
    {
        parent::__construct();
        $this->siteProduct = $siteProduct;
        $this->countedFull = $countedFull;
        $this->countedEmpty = $countedEmpty;
        $this->countedAt = $countedAt ?? new \DateTimeImmutable();
    }

    #[Groups(['stock_count:read'])]
    public function getSiteProductId(): ?string
    {
        return $this->siteProduct?->getId()->toRfc4122();
    }

    #[Groups(['stock_count:read'])]
    public function getFormat(): ?string
    {
        return $this->siteProduct?->getFormat();
    }

    #[Groups(['stock_count:read'])]
    public function isDeposit(): bool
    {
        return (bool) $this->siteProduct?->isDeposit();
    }

    public function getCountedAt(): \DateTimeImmutable
    {
        return $this->countedAt;
    }

    public function setCountedAt(\DateTimeImmutable $countedAt, bool $clockCorrected = false): static
    {
        $this->countedAt = $countedAt;
        $this->clockCorrected = $clockCorrected;

        return $this;
    }

    public function isClockCorrected(): bool
    {
        return $this->clockCorrected;
    }

    public function isRecount(): bool
    {
        return $this->recount;
    }

    public function askRecount(): void
    {
        $this->recount = true;
        $this->reason = null;
    }

    /** Nouveau chiffre après recomptage : le premier est gardé pour l'historique. */
    public function recounted(int $full, ?int $empty, \DateTimeImmutable $at, bool $clockCorrected): void
    {
        if (null === $this->firstCountedAt) {
            $this->firstCountFull = $this->countedFull;
            $this->firstCountEmpty = $this->countedEmpty;
            $this->firstCountedAt = $this->countedAt;
        }
        $this->countedFull = $full;
        $this->countedEmpty = $empty;
        $this->setCountedAt($at, $clockCorrected);
        $this->recount = false;
    }

    public function getFirstCountFull(): ?int
    {
        return $this->firstCountFull;
    }

    public function getFirstCountEmpty(): ?int
    {
        return $this->firstCountEmpty;
    }

    public function getFirstCountedAt(): ?\DateTimeImmutable
    {
        return $this->firstCountedAt;
    }

    public function getSinceFull(): ?int
    {
        return $this->sinceFull;
    }

    public function getCorrectedFromFull(): ?int
    {
        return $this->correctedFromFull;
    }

    /**
     * Opération faite avant le comptage mais reçue après la validation : l'attendu
     * relevé était faux de $deltaFull / $deltaEmpty. L'écart est recalculé.
     */
    public function correct(int $deltaFull, int $deltaEmpty, int $purchasePrice, int $deposit): void
    {
        $this->correctedFromFull ??= $this->discrepancyFull;
        $this->snapshot(($this->expectedFull ?? 0) + $deltaFull, ($this->expectedEmpty ?? 0) + $deltaEmpty, $purchasePrice, $deposit, $this->sinceFull);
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

    public function snapshot(int $expectedFull, int $expectedEmpty, int $purchasePrice, int $deposit, ?int $sinceFull = null): void
    {
        $this->sinceFull = $sinceFull;
        $this->expectedFull = $expectedFull;
        $this->expectedEmpty = $expectedEmpty;
        $this->discrepancyFull = $this->countedFull - $expectedFull;
        $this->discrepancyEmpty = null === $this->countedEmpty ? 0 : $this->countedEmpty - $expectedEmpty;
        $this->discrepancyValue = $this->discrepancyFull * $purchasePrice + $this->discrepancyEmpty * $deposit;
    }

    public function hasDiscrepancy(): bool
    {
        return 0 !== ($this->discrepancyFull ?? 0) || 0 !== ($this->discrepancyEmpty ?? 0);
    }
}
