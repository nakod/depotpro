<?php

namespace App\Entity;

use ApiPlatform\Doctrine\Orm\Filter\BooleanFilter;
use ApiPlatform\Doctrine\Orm\Filter\DateFilter;
use ApiPlatform\Doctrine\Orm\Filter\ExactFilter;
use ApiPlatform\Doctrine\Orm\Filter\FreeTextQueryFilter;
use ApiPlatform\Doctrine\Orm\Filter\OrFilter;
use ApiPlatform\Doctrine\Orm\Filter\PartialSearchFilter;
use ApiPlatform\Doctrine\Orm\Filter\SortFilter;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Delete;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\Post;
use ApiPlatform\Metadata\QueryParameter;
use App\Enum\ProductCategory;
use App\Repository\ProductRepository;
use App\State\Processor\ProductProcessor;
use App\State\Processor\SoftDeleteProcessor;
use App\State\Provider\ProductProvider;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Produit du catalogue : commun à la plateforme (dépôt nul, géré par le
 * Super-admin) ou propre à un dépôt. Les prix et le stock sont par dépôt :
 * ils sont ajoutés à la lecture par App\State\Provider\ProduitProvider
 * (prix d'achat invisible pour vendeur et magasinier).
 */
#[ORM\Table(name: 'dp_product')]
#[ORM\Index(name: 'IDX_PRODUCT_UPDATED', columns: ['updated'])]
#[ORM\Entity(repositoryClass: ProductRepository::class)]
#[ApiResource(
    operations: [
        new GetCollection(provider: ProductProvider::class),
        new Get(provider: ProductProvider::class),
        new Post(security: "is_granted('ROLE_MANAGER') or is_granted('ROLE_SUPER_ADMIN')", processor: ProductProcessor::class),
        new Patch(security: "is_granted('PRODUCT_EDIT', object)", processor: ProductProcessor::class),
        new Delete(security: "is_granted('PRODUCT_EDIT', object)", processor: SoftDeleteProcessor::class),
    ],
    normalizationContext: ['groups' => ['product:read', 'reference:read', 'id', 'timestamps']],
    denormalizationContext: ['groups' => ['product:write', 'reference:write']],
    order: ['name' => 'ASC'],
    security: "is_granted('ROLE_USER')",
    parameters: [
        'q' => new QueryParameter(filter: new FreeTextQueryFilter(new OrFilter(new PartialSearchFilter())), properties: ['name', 'format', 'barcode', 'abbreviation']),
        'order[name]' => new QueryParameter(filter: new SortFilter(), property: 'name'),
        'order[category]' => new QueryParameter(filter: new SortFilter(), property: 'category'),
        'category' => new QueryParameter(filter: new ExactFilter(), property: 'category'),
        'active' => new QueryParameter(filter: new BooleanFilter(), property: 'active'),
        'barcode' => new QueryParameter(filter: new ExactFilter(), property: 'barcode'),
        // Synchronisation différentielle : updated[after]=2026-12-01T10:00:00
        'updated' => new QueryParameter(filter: new DateFilter(), property: 'updated'),
    ],
)]
class Product extends BaseEntity implements CompanySharedInterface, SoftDeletableInterface
{
    use CompanySharedTrait;
    use SoftDeletableTrait;

    #[ORM\Column(type: Types::STRING, length: 120)]
    #[Groups(['product:read', 'product:write', 'product:ref'])]
    #[Assert\NotBlank]
    #[Assert\Length(max: 120)]
    private ?string $name = null;

    /** « 65 cl · casier 12 » */
    #[ORM\Column(type: Types::STRING, length: 80, nullable: true)]
    #[Groups(['product:read', 'product:write', 'product:ref'])]
    private ?string $format = null;

    #[ORM\Column(type: Types::STRING, length: 20, enumType: ProductCategory::class)]
    #[Groups(['product:read', 'product:write'])]
    private ProductCategory $category = ProductCategory::BEER;

    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['product:read', 'product:write'])]
    #[Assert\Positive]
    private int $unitsPerCrate = 12;

    /** Faux pour l'eau en pack (pas d'emballage consigné). */
    #[ORM\Column(type: Types::BOOLEAN)]
    #[Groups(['product:read', 'product:write'])]
    private bool $deposit = true;

    #[ORM\Column(type: Types::STRING, length: 50, nullable: true)]
    #[Groups(['product:read', 'product:write'])]
    private ?string $barcode = null;

    /** Couleurs de la pastille : fond et texte (#FDECEA, #B42318). */
    #[ORM\Column(type: Types::STRING, length: 7, nullable: true)]
    #[Groups(['product:read', 'product:write'])]
    #[Assert\Regex(pattern: '/^#[0-9A-Fa-f]{6}$/')]
    private ?string $color = null;

    #[ORM\Column(type: Types::STRING, length: 7, nullable: true)]
    #[Groups(['product:read', 'product:write'])]
    #[Assert\Regex(pattern: '/^#[0-9A-Fa-f]{6}$/')]
    private ?string $textColor = null;

    #[ORM\Column(type: Types::STRING, length: 4, nullable: true)]
    #[Groups(['product:read', 'product:write', 'product:ref'])]
    #[Assert\Length(max: 4)]
    private ?string $abbreviation = null;

    #[ORM\Column(type: Types::BOOLEAN)]
    #[Groups(['product:read', 'product:write'])]
    private bool $active = true;

    // --- Valeurs du dépôt actif, renseignées par ProduitProvider (non persistées) ---

    #[Groups(['product:read'])]
    public ?int $salePrice = null;

    #[Groups(['price:purchase'])]
    public ?int $purchasePrice = null;

    #[Groups(['product:read'])]
    public ?int $fullCrates = null;

    #[Groups(['product:read'])]
    public ?int $emptyCrates = null;

    #[Groups(['product:read'])]
    public ?int $alertThreshold = null;

    /** Commun à la plateforme (catalogue proposé aux compagnies). */
    #[Groups(['product:read'])]
    public function isShared(): bool
    {
        return null === $this->company;
    }

    public function getName(): ?string
    {
        return $this->name;
    }

    public function setName(?string $name): static
    {
        $this->name = $name;

        return $this;
    }

    public function getFormat(): ?string
    {
        return $this->format;
    }

    public function setFormat(?string $format): static
    {
        $this->format = $format;

        return $this;
    }

    public function getCategory(): ProductCategory
    {
        return $this->category;
    }

    public function setCategory(ProductCategory $category): static
    {
        $this->category = $category;

        return $this;
    }

    public function getUnitsPerCrate(): int
    {
        return $this->unitsPerCrate;
    }

    public function setUnitsPerCrate(int $unitsPerCrate): static
    {
        $this->unitsPerCrate = $unitsPerCrate;

        return $this;
    }

    public function isDeposit(): bool
    {
        return $this->deposit;
    }

    public function setDeposit(bool $deposit): static
    {
        $this->deposit = $deposit;

        return $this;
    }

    public function getBarcode(): ?string
    {
        return $this->barcode;
    }

    public function setBarcode(?string $barcode): static
    {
        $this->barcode = $barcode;

        return $this;
    }

    public function getColor(): ?string
    {
        return $this->color;
    }

    public function setColor(?string $color): static
    {
        $this->color = $color;

        return $this;
    }

    public function getTextColor(): ?string
    {
        return $this->textColor;
    }

    public function setTextColor(?string $textColor): static
    {
        $this->textColor = $textColor;

        return $this;
    }

    public function getAbbreviation(): ?string
    {
        return $this->abbreviation;
    }

    public function setAbbreviation(?string $abbreviation): static
    {
        $this->abbreviation = $abbreviation;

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

    public function getLabel(): string
    {
        return trim($this->name.' '.($this->format ? '('.$this->format.')' : ''));
    }
}
