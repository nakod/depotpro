<?php

namespace App\Entity;

use ApiPlatform\Doctrine\Orm\Filter\BooleanFilter;
use ApiPlatform\Doctrine\Orm\Filter\DateFilter;
use ApiPlatform\Doctrine\Orm\Filter\FreeTextQueryFilter;
use ApiPlatform\Doctrine\Orm\Filter\IriFilter;
use ApiPlatform\Doctrine\Orm\Filter\OrFilter;
use ApiPlatform\Doctrine\Orm\Filter\PartialSearchFilter;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\Post;
use ApiPlatform\Metadata\QueryParameter;
use App\Dto\SiteProductInput;
use App\Dto\SiteProductPatchInput;
use App\Repository\SiteProductRepository;
use App\State\Processor\SiteProductProcessor;
use ApiPlatform\Metadata\ApiProperty;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;

/**
 * Catalogue d'un site (point 10) : un produit générique, son prix de vente et
 * d'achat, son stock (cache du journal) et ses réglages. Le stock n'est écrit
 * que par StockService ; les réglages sont tracés dans `traces`.
 */
#[ORM\Table(name: 'dp_site_product')]
#[ORM\UniqueConstraint(name: 'UNIQ_SITE_PRODUCT', columns: ['site_id', 'product_id'])]
#[ORM\Entity(repositoryClass: SiteProductRepository::class)]
#[ApiResource(
    operations: [
        new GetCollection(),
        new Get(),
        new Post(input: SiteProductInput::class, processor: SiteProductProcessor::class, security: "is_granted('ROLE_MANAGER')"),
        new Patch(input: SiteProductPatchInput::class, processor: SiteProductProcessor::class, security: "is_granted('ROLE_MANAGER')"),
    ],
    normalizationContext: ['groups' => ['site_product:read', 'id', 'timestamps']],
    order: ['sortOrder' => 'ASC', 'customName' => 'ASC'],
    security: "is_granted('ROLE_USER')",
    parameters: [
        'q' => new QueryParameter(filter: new FreeTextQueryFilter(new OrFilter(new PartialSearchFilter())), properties: ['customName', 'product.name', 'product.format', 'product.barcode', 'product.abbreviation']),
        'category' => new QueryParameter(filter: new IriFilter(), property: 'product.category'),
        'active' => new QueryParameter(filter: new BooleanFilter(), property: 'active'),
        // Synchronisation différentielle des catalogues (offline).
        'updated' => new QueryParameter(filter: new DateFilter(), property: 'updated'),
    ],
)]
class SiteProduct extends BaseEntity implements SiteScopedInterface
{
    use SiteScopedTrait;

    #[ORM\ManyToOne(targetEntity: Product::class)]
    #[ORM\JoinColumn(nullable: false)]
    #[ApiProperty(readableLink: false)]
    #[Groups(['site_product:read'])]
    private ?Product $product = null;

    /** Nom propre au site (« Castel petit »), facultatif. */
    #[ORM\Column(type: Types::STRING, length: 120, nullable: true)]
    #[Groups(['site_product:read', 'site_product:write'])]
    private ?string $customName = null;

    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['site_product:read', 'site_product:write'])]
    private int $salePrice = 0;

    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['site_product:write', 'price:purchase'])]
    private int $purchasePrice = 0;

    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['site_product:manager'])]
    private int $fullCrates = 0;

    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['site_product:manager'])]
    private int $emptyCrates = 0;

    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['site_product:write', 'site_product:manager'])]
    private int $alertThreshold = 0;

    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['site_product:read', 'site_product:write'])]
    private int $sortOrder = 0;

    #[ORM\Column(type: Types::BOOLEAN)]
    #[Groups(['site_product:read', 'site_product:write'])]
    private bool $active = true;

    /** Journal des réglages (jamais envoyé par l'appareil). */
    #[ORM\Column(type: Types::JSON)]
    #[Groups(['site_product:manager'])]
    private array $traces = [];

    #[ORM\Version]
    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['site_product:read'])]
    private int $version = 1;

    public function getProduct(): ?Product
    {
        return $this->product;
    }

    public function setProduct(?Product $product): static
    {
        $this->product = $product;

        return $this;
    }

    #[Groups(['site_product:read'])]
    public function getProductId(): ?string
    {
        return $this->product?->getId()->toRfc4122();
    }

    public function getCustomName(): ?string
    {
        return $this->customName;
    }

    public function setCustomName(?string $customName): static
    {
        $this->customName = $customName;

        return $this;
    }

    #[Groups(['site_product:read'])]
    public function getName(): ?string
    {
        return $this->customName ?? $this->product?->getName();
    }

    /** Compatibilité avec les écrans qui lisent productName. */
    #[Groups(['site_product:read', 'movement:read'])]
    public function getProductName(): ?string
    {
        return $this->getName();
    }

    #[Groups(['site_product:read'])]
    public function getFormat(): ?string
    {
        return $this->product?->getFormat();
    }

    #[ApiProperty(readableLink: false)]
    #[Groups(['site_product:read'])]
    public function getCategory(): ?Category
    {
        return $this->product?->getCategory();
    }

    #[Groups(['site_product:read'])]
    public function getCategoryLabel(): ?string
    {
        return $this->product?->getCategoryLabel();
    }

    #[Groups(['site_product:read'])]
    public function isDeposit(): bool
    {
        return $this->product?->isDeposit() ?? false;
    }

    #[Groups(['site_product:read'])]
    public function getUnitsPerCrate(): int
    {
        return $this->product?->getUnitsPerCrate() ?? 12;
    }

    #[Groups(['site_product:read'])]
    public function getBarcode(): ?string
    {
        return $this->product?->getBarcode();
    }

    #[Groups(['site_product:read'])]
    public function getColor(): ?string
    {
        return $this->product?->getColor();
    }

    #[Groups(['site_product:read'])]
    public function getTextColor(): ?string
    {
        return $this->product?->getTextColor();
    }

    #[Groups(['site_product:read'])]
    public function getAbbreviation(): ?string
    {
        return $this->product?->getAbbreviation();
    }

    public function getSalePrice(): int
    {
        return $this->salePrice;
    }

    public function setSalePrice(int $salePrice): static
    {
        $this->salePrice = $salePrice;

        return $this;
    }

    public function getPurchasePrice(): int
    {
        return $this->purchasePrice;
    }

    public function setPurchasePrice(int $purchasePrice): static
    {
        $this->purchasePrice = $purchasePrice;

        return $this;
    }

    public function getFullCrates(): int
    {
        return $this->fullCrates;
    }

    public function getEmptyCrates(): int
    {
        return $this->emptyCrates;
    }

    /** Réservé à StockService. */
    public function apply(int $deltaFull, int $deltaEmpty): void
    {
        $this->fullCrates += $deltaFull;
        $this->emptyCrates += $deltaEmpty;
        $this->touch();
    }

    /** Réservé à app:stock:rebuild. */
    public function overwrite(int $fullCrates, int $emptyCrates): void
    {
        $this->fullCrates = $fullCrates;
        $this->emptyCrates = $emptyCrates;
        $this->touch();
    }

    public function getAlertThreshold(): int
    {
        return $this->alertThreshold;
    }

    public function setAlertThreshold(int $alertThreshold): static
    {
        $this->alertThreshold = $alertThreshold;

        return $this;
    }

    public function getSortOrder(): int
    {
        return $this->sortOrder;
    }

    public function setSortOrder(int $sortOrder): static
    {
        $this->sortOrder = $sortOrder;

        return $this;
    }

    public function isActive(): bool
    {
        return $this->active;
    }

    public function setActive(bool $active): static
    {
        $this->active = $active;

        return $this;
    }

    public function getTraces(): array
    {
        return $this->traces;
    }

    public function setTraces(array $traces): static
    {
        $this->traces = $traces;

        return $this;
    }

    public function getVersion(): int
    {
        return $this->version;
    }

    /** ok | bas | rupture_proche (maquette produits.html). */
    #[Groups(['site_product:manager'])]
    public function getStatus(): string
    {
        if ($this->alertThreshold > 0 && $this->fullCrates < $this->alertThreshold * 0.5) {
            return 'rupture_proche';
        }
        if ($this->fullCrates < $this->alertThreshold) {
            return 'bas';
        }

        return 'ok';
    }

    #[Groups(['site_product:manager', 'price:purchase'])]
    public function getPurchaseValue(): int
    {
        return $this->fullCrates * $this->purchasePrice;
    }

    #[Groups(['site_product:read'])]
    public function getUpdatedAt(): \DateTimeImmutable
    {
        return $this->updated;
    }
}
