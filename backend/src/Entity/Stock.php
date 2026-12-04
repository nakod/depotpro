<?php

namespace App\Entity;

use ApiPlatform\Doctrine\Orm\Filter\DateFilter;
use ApiPlatform\Doctrine\Orm\Filter\IriFilter;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\QueryParameter;
use App\Repository\StockRepository;
use App\State\Provider\StockProvider;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Stock plein et vide d'un produit dans un dépôt. CACHE de dp_mouvement_stock :
 * seul App\Service\StockService l'écrit (dans la transaction du mouvement) ;
 * l'API ne permet de modifier que le seuil d'alerte.
 */
#[ORM\Table(name: 'dp_stock')]
#[ORM\UniqueConstraint(name: 'UNIQ_STOCK', columns: ['site_id', 'product_id'])]
#[ORM\Entity(repositoryClass: StockRepository::class)]
#[ApiResource(
    operations: [
        new GetCollection(provider: StockProvider::class, paginationEnabled: false),
        new Get(provider: StockProvider::class),
        new Patch(security: "is_granted('ROLE_MANAGER')", denormalizationContext: ['groups' => ['stock:write']]),
    ],
    normalizationContext: ['groups' => ['stock:read', 'id']],
    security: "is_granted('ROLE_SELLER') or is_granted('ROLE_STOREKEEPER')",
    parameters: [
        'product' => new QueryParameter(filter: new IriFilter(), property: 'product'),
        'updated' => new QueryParameter(filter: new DateFilter(), property: 'updated'),
    ],
)]
class Stock extends BaseEntity implements SiteScopedInterface
{
    use SiteScopedTrait;

    #[ORM\ManyToOne(targetEntity: Product::class)]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    #[Groups(['stock:read'])]
    private ?Product $product = null;

    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['stock:read'])]
    private int $fullCrates = 0;

    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['stock:read'])]
    private int $emptyCrates = 0;

    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['stock:read', 'stock:write'])]
    #[Assert\PositiveOrZero]
    private int $alertThreshold = 0;

    /** Valeur du stock plein au prix d'achat (gérant), renseignée par StockProvider. */
    #[Groups(['price:purchase'])]
    public ?int $purchaseValue = null;

    #[Groups(['stock:read'])]
    public ?int $salePrice = null;

    public function __construct(?Site $site = null, ?Product $product = null)
    {
        parent::__construct();
        $this->site = $site;
        $this->product = $product;
    }

    public function getProduct(): ?Product
    {
        return $this->product;
    }

    #[Groups(['stock:read'])]
    public function getProductName(): ?string
    {
        return $this->product?->getName();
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

    /** ok | bas | rupture_proche (maquette stocks.html). */
    #[Groups(['stock:read'])]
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

    #[Groups(['stock:read'])]
    public function getUpdatedAt(): \DateTimeImmutable
    {
        return $this->updated;
    }
}
