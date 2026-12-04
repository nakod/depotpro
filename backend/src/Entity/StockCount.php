<?php

namespace App\Entity;

use ApiPlatform\Doctrine\Orm\Filter\ExactFilter;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Post;
use ApiPlatform\Metadata\QueryParameter;
use App\Dto\StockCountInput;
use App\Dto\StockCountValidationInput;
use App\Enum\StockCountStatus;
use App\Repository\StockCountRepository;
use App\State\Processor\StockCountProcessor;
use App\State\Processor\StockCountValidationProcessor;
use Doctrine\Common\Collections\ArrayCollection;
use Doctrine\Common\Collections\Collection;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;

/**
 * Inventaire : comptage pleins + vides. En mode aveugle, les quantités
 * théoriques ne sont photographiées par le serveur QU'À la validation
 * (par une autre personne que le compteur) et jamais renvoyées au compteur.
 */
#[ORM\Table(name: 'dp_stock_count')]
#[ORM\Entity(repositoryClass: StockCountRepository::class)]
#[ApiResource(
    operations: [
        new GetCollection(),
        new Get(),
        new Post(input: StockCountInput::class, processor: StockCountProcessor::class, security: "is_granted('ROLE_STOREKEEPER')"),
        new Post(uriTemplate: '/stock_counts/{id}/validate', input: StockCountValidationInput::class,
            processor: StockCountValidationProcessor::class, security: "is_granted('ROLE_MANAGER')", status: 200, name: 'stock_count_validate',
            normalizationContext: ['groups' => ['stock_count:read', 'operation:read', 'id'], 'item_uri_template' => '/stock_counts/{id}']),
    ],
    normalizationContext: ['groups' => ['stock_count:read', 'operation:read', 'id']],
    order: ['occurredAt' => 'DESC'],
    security: "is_granted('ROLE_STOREKEEPER')",
    parameters: [
        'status' => new QueryParameter(filter: new ExactFilter(), property: 'status'),
    ],
)]
class StockCount extends BaseEntity implements OperationInterface
{
    use OperationTrait;

    #[ORM\Column(type: Types::STRING, length: 20)]
    #[Groups(['stock_count:read'])]
    private ?string $number = null;

    #[ORM\Column(type: Types::BOOLEAN)]
    #[Groups(['stock_count:read'])]
    private bool $blind = true;

    #[ORM\Column(type: Types::STRING, length: 20, enumType: StockCountStatus::class)]
    #[Groups(['stock_count:read'])]
    private StockCountStatus $status = StockCountStatus::COUNTED;

    #[ORM\ManyToOne(targetEntity: User::class)]
    #[ORM\JoinColumn(nullable: true, onDelete: 'SET NULL')]
    private ?User $validatedBy = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE, nullable: true)]
    #[Groups(['stock_count:read'])]
    private ?\DateTimeImmutable $validatedAt = null;

    #[ORM\Column(type: Types::TEXT, nullable: true)]
    #[Groups(['stock_count:read'])]
    private ?string $comment = null;

    /** @var Collection<int, LigneInventaire> */
    #[ORM\OneToMany(targetEntity: StockCountLine::class, mappedBy: 'stockCount', cascade: ['persist'])]
    #[Groups(['stock_count:read'])]
    private Collection $lines;

    public function __construct(?\Symfony\Component\Uid\Uuid $id = null)
    {
        parent::__construct($id);
        $this->lines = new ArrayCollection();
    }

    public function getNumber(): ?string
    {
        return $this->number;
    }

    public function setNumber(?string $number): static
    {
        $this->number = $number;

        return $this;
    }

    public function isBlind(): bool
    {
        return $this->blind;
    }

    public function setBlind(bool $blind): static
    {
        $this->blind = $blind;

        return $this;
    }

    public function getStatus(): StockCountStatus
    {
        return $this->status;
    }

    #[Groups(['stock_count:read'])]
    public function getCountedByName(): ?string
    {
        return $this->user?->getFullName();
    }

    #[Groups(['stock_count:read'])]
    public function getValidatedByName(): ?string
    {
        return $this->validatedBy?->getFullName();
    }

    public function getValidatedBy(): ?User
    {
        return $this->validatedBy;
    }

    public function getValidatedAt(): ?\DateTimeImmutable
    {
        return $this->validatedAt;
    }

    public function validate(User $par): void
    {
        $this->validatedBy = $par;
        $this->validatedAt = new \DateTimeImmutable();
        $this->status = StockCountStatus::VALIDATED;
    }

    public function getComment(): ?string
    {
        return $this->comment;
    }

    public function setComment(?string $comment): static
    {
        $this->comment = $comment;

        return $this;
    }

    /** Valeur totale des écarts (gérant). */
    #[Groups(['stock_count:manager'])]
    public function getDiscrepanciesValue(): int
    {
        return array_sum(array_map(static fn (StockCountLine $l) => $l->getDiscrepancyValue() ?? 0, $this->lines->toArray()));
    }

    /** @return Collection<int, LigneInventaire> */
    public function getLines(): Collection
    {
        return $this->lines;
    }

    public function addLine(StockCountLine $line): static
    {
        if (!$this->lines->contains($line)) {
            $this->lines->add($line);
            $line->setStockCount($this);
        }

        return $this;
    }
}
