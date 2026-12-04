<?php

namespace App\Entity;

use ApiPlatform\Doctrine\Orm\Filter\DateFilter;
use ApiPlatform\Doctrine\Orm\Filter\IriFilter;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Post;
use ApiPlatform\Metadata\QueryParameter;
use App\Repository\ProductPriceRepository;
use App\State\Processor\ProductPriceProcessor;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Historique des prix d'un produit dans un dépôt (ajout seul : un changement
 * de prix crée une ligne, l'ancienne n'est jamais modifiée). Le prix courant
 * est le plus récent dont valableDu est passé.
 */
#[ORM\Table(name: 'dp_product_price')]
#[ORM\Index(name: 'IDX_PRICE_CURRENT', columns: ['company_id', 'product_id', 'valid_from'])]
#[ORM\Entity(repositoryClass: ProductPriceRepository::class)]
#[ApiResource(
    operations: [
        new GetCollection(security: "is_granted('ROLE_MANAGER')"),
        new Get(security: "is_granted('ROLE_MANAGER')"),
        new Post(security: "is_granted('ROLE_MANAGER')", processor: ProductPriceProcessor::class),
    ],
    normalizationContext: ['groups' => ['price:read', 'id', 'timestamps']],
    denormalizationContext: ['groups' => ['price:write']],
    order: ['validFrom' => 'DESC'],
    parameters: [
        'product' => new QueryParameter(filter: new IriFilter(), property: 'product'),
        'updated' => new QueryParameter(filter: new DateFilter(), property: 'updated'),
    ],
)]
class ProductPrice extends BaseEntity implements CompanyScopedInterface, SiteSharedInterface
{
    use CompanyScopedTrait;
    use SiteSharedTrait;

    #[ORM\ManyToOne(targetEntity: Product::class)]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    #[Groups(['price:read', 'price:write'])]
    #[Assert\NotNull]
    private ?Product $product = null;

    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['price:read', 'price:write'])]
    #[Assert\PositiveOrZero]
    private int $purchasePrice = 0;

    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['price:read', 'price:write'])]
    #[Assert\Positive]
    private int $salePrice = 0;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    #[Groups(['price:read', 'price:write'])]
    private ?\DateTimeImmutable $validFrom = null;

    #[ORM\ManyToOne(targetEntity: User::class)]
    #[ORM\JoinColumn(nullable: true, onDelete: 'SET NULL')]
    private ?User $enteredBy = null;

    #[Groups(['price:read'])]
    public function getEnteredByName(): ?string
    {
        return $this->enteredBy?->getFullName();
    }

    #[Groups(['price:read'])]
    public function getMargin(): int
    {
        return $this->salePrice - $this->purchasePrice;
    }

    public function getProduct(): ?Product
    {
        return $this->product;
    }

    public function setProduct(?Product $product): static
    {
        $this->product = $product;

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

    public function getSalePrice(): int
    {
        return $this->salePrice;
    }

    public function setSalePrice(int $salePrice): static
    {
        $this->salePrice = $salePrice;

        return $this;
    }

    public function getValidFrom(): ?\DateTimeImmutable
    {
        return $this->validFrom;
    }

    public function setValidFrom(?\DateTimeImmutable $validFrom): static
    {
        $this->validFrom = $validFrom;

        return $this;
    }

    public function getEnteredBy(): ?User
    {
        return $this->enteredBy;
    }

    public function setEnteredBy(?User $enteredBy): static
    {
        $this->enteredBy = $enteredBy;

        return $this;
    }
}
