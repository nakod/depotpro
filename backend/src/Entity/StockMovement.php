<?php

namespace App\Entity;

use ApiPlatform\Doctrine\Orm\Filter\DateFilter;
use ApiPlatform\Doctrine\Orm\Filter\ExactFilter;
use ApiPlatform\Doctrine\Orm\Filter\IriFilter;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Post;
use ApiPlatform\Metadata\QueryParameter;
use App\Dto\BreakageInput;
use App\Enum\StockMovementType;
use App\Repository\StockMovementRepository;
use App\State\Processor\BreakageProcessor;
use ApiPlatform\Metadata\ApiProperty;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;

/**
 * Journal de stock : la vérité comptable. AJOUT SEUL (aucun PATCH / DELETE) ;
 * écrit uniquement par App\Service\StockService.
 * stock.pleins = SUM(deltaPleins), stock.vides = SUM(deltaVides).
 */
#[ORM\Table(name: 'dp_stock_movement')]
#[ORM\Index(name: 'IDX_MVT_PRODUCT', columns: ['site_id', 'site_product_id', 'occurred_at'])]
#[ORM\Index(name: 'IDX_MVT_SOURCE', columns: ['source_type', 'source_id'])]
#[ORM\Index(name: 'IDX_MVT_OCCURRED', columns: ['occurred_at'])]
#[ORM\Entity(repositoryClass: StockMovementRepository::class)]
#[ApiResource(
    operations: [
        // Gérant et plus : le magasinier compte à l'aveugle, le caissier ne voit pas le stock.
        new GetCollection(security: "is_granted('ROLE_MANAGER')"),
        new Get(security: "is_granted('ROLE_MANAGER')"),
        // Déclaration de casse (magasinier) : un mouvement « casse ».
        new Post(uriTemplate: '/breakages', input: BreakageInput::class, processor: BreakageProcessor::class,
            security: "is_granted('ROLE_STOREKEEPER')", name: 'breakage_declare'),
    ],
    normalizationContext: ['groups' => ['movement:read', 'operation:read', 'id']],
    order: ['occurredAt' => 'DESC'],
    parameters: [
        'siteProduct' => new QueryParameter(filter: new IriFilter(), property: 'siteProduct'),
        'type' => new QueryParameter(filter: new ExactFilter(), property: 'type'),
        'occurredAt' => new QueryParameter(filter: new DateFilter(), property: 'occurredAt'),
        'sourceId' => new QueryParameter(filter: new ExactFilter(), property: 'sourceId'),
    ],
)]
class StockMovement extends BaseEntity implements OperationInterface
{
    use OperationTrait;

    #[ORM\ManyToOne(targetEntity: SiteProduct::class)]
    #[ORM\JoinColumn(nullable: false)]
    #[Groups(['movement:read'])]
    private ?SiteProduct $siteProduct = null;

    #[ORM\Column(type: Types::STRING, length: 30, enumType: StockMovementType::class)]
    #[Groups(['movement:read'])]
    private StockMovementType $type;

    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['movement:read'])]
    private int $deltaFull = 0;

    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['movement:read'])]
    private int $deltaEmpty = 0;

    #[ORM\Column(type: Types::STRING, length: 30, nullable: true)]
    #[Groups(['movement:read'])]
    private ?string $sourceType = null;

    #[ORM\Column(type: Types::STRING, length: 36, nullable: true)]
    #[Groups(['movement:read'])]
    private ?string $sourceId = null;

    #[ORM\Column(type: Types::STRING, length: 255, nullable: true)]
    #[Groups(['movement:read'])]
    private ?string $label = null;

    /** Extrait vidéo rattaché (option « preuve vidéo »). */
    #[ORM\Column(type: Types::STRING, length: 255, nullable: true)]
    #[Groups(['movement:read'])]
    private ?string $videoUrl = null;

    public function __construct(Site $site, SiteProduct $siteProduct, StockMovementType $type, int $deltaFull, int $deltaEmpty)
    {
        parent::__construct();
        $this->site = $site;
        $this->siteProduct = $siteProduct;
        $this->type = $type;
        $this->deltaFull = $deltaFull;
        $this->deltaEmpty = $deltaEmpty;
    }

    public function getSiteProduct(): ?SiteProduct
    {
        return $this->siteProduct;
    }

    #[ApiProperty(readableLink: false)]
    #[Groups(['movement:read'])]
    public function getProduct(): ?Product
    {
        return $this->siteProduct?->getProduct();
    }

    #[Groups(['movement:read'])]
    public function getProductName(): ?string
    {
        return $this->siteProduct?->getName();
    }

    public function getType(): StockMovementType
    {
        return $this->type;
    }

    public function getDeltaFull(): int
    {
        return $this->deltaFull;
    }

    public function getDeltaEmpty(): int
    {
        return $this->deltaEmpty;
    }

    public function getSourceType(): ?string
    {
        return $this->sourceType;
    }

    public function getSourceId(): ?string
    {
        return $this->sourceId;
    }

    public function setSource(?string $type, ?string $id): static
    {
        $this->sourceType = $type;
        $this->sourceId = $id;

        return $this;
    }

    public function getLabel(): ?string
    {
        return $this->label;
    }

    public function setLabel(?string $label): static
    {
        $this->label = $label;

        return $this;
    }

    public function getVideoUrl(): ?string
    {
        return $this->videoUrl;
    }

    #[Groups(['movement:read'])]
    public function getUserName(): ?string
    {
        return $this->user?->getFullName();
    }
}
