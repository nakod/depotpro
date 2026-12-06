<?php

namespace App\Entity;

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
use App\Dto\ReminderInput;
use App\Dto\CrateReturnInput;
use App\Enum\CustomerType;
use App\Repository\CustomerRepository;
use App\State\Processor\CustomerProcessor;
use App\State\Processor\ReminderProcessor;
use App\State\Processor\CrateReturnProcessor;
use App\State\Processor\SoftDeleteProcessor;
use App\State\Provider\UnpaidCustomersProvider;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Client du dépôt. Les soldes sont un cache recalculable de dp_ecriture_client
 * (App\Service\ClientLedgerService) : jamais modifiables par l'API.
 */
#[ORM\Table(name: 'dp_customer')]
#[ORM\Index(name: 'IDX_CUSTOMER_UPDATED', columns: ['updated'])]
#[ORM\Entity(repositoryClass: CustomerRepository::class)]
#[ApiResource(
    operations: [
        new GetCollection(uriTemplate: '/customers/unpaid', provider: UnpaidCustomersProvider::class,
            security: "is_granted('ROLE_MANAGER')", name: 'customers_unpaid', paginationEnabled: false),
        new GetCollection(),
        new Get(),
        // Le caissier crée un client (plafond forcé à 0, point 17) ; seul le gérant modifie une fiche.
        new Post(security: "is_granted('ROLE_SELLER')", processor: CustomerProcessor::class),
        new Patch(security: "is_granted('ROLE_MANAGER')", processor: CustomerProcessor::class),
        new Delete(security: "is_granted('ROLE_MANAGER')", processor: SoftDeleteProcessor::class),
        new Post(uriTemplate: '/customers/{id}/crate-returns', input: CrateReturnInput::class,
            processor: CrateReturnProcessor::class, security: "is_granted('ROLE_SELLER') or is_granted('ROLE_STOREKEEPER')",
            status: 200, name: 'customer_crate_return', denormalizationContext: ['groups' => ['customer:action']],
            normalizationContext: ['groups' => ['customer:read', 'reference:read', 'id', 'timestamps'], 'item_uri_template' => '/customers/{id}']),
        new Post(uriTemplate: '/customers/{id}/reminders', input: ReminderInput::class,
            processor: ReminderProcessor::class, security: "is_granted('ROLE_MANAGER')", status: 202, name: 'customer_reminder', denormalizationContext: ['groups' => ['customer:action']]),
    ],
    normalizationContext: ['groups' => ['customer:read', 'reference:read', 'id', 'timestamps']],
    denormalizationContext: ['groups' => ['customer:write', 'reference:write']],
    order: ['name' => 'ASC'],
    security: "is_granted('ROLE_SELLER') or is_granted('ROLE_STOREKEEPER')",
    parameters: [
        'q' => new QueryParameter(filter: new FreeTextQueryFilter(new OrFilter(new PartialSearchFilter())), properties: ['name', 'district', 'phone']),
        'order[name]' => new QueryParameter(filter: new SortFilter(), property: 'name'),
        'order[moneyBalance]' => new QueryParameter(filter: new SortFilter(), property: 'moneyBalance'),
        'type' => new QueryParameter(filter: new ExactFilter(), property: 'type'),
        'updated' => new QueryParameter(filter: new DateFilter(), property: 'updated'),
    ],
)]
class Customer extends BaseEntity implements CompanyScopedInterface, SoftDeletableInterface
{
    use CompanyScopedTrait;
    use SoftDeletableTrait;

    #[ORM\Column(type: Types::STRING, length: 150)]
    #[Groups(['customer:read', 'customer:write', 'customer:ref'])]
    #[Assert\NotBlank]
    #[Assert\Length(max: 150)]
    private ?string $name = null;

    #[ORM\Column(type: Types::STRING, length: 20, enumType: CustomerType::class)]
    #[Groups(['customer:read', 'customer:write'])]
    private CustomerType $type = CustomerType::MAQUIS;

    /** Type « Autre » : précision facultative (ex. « Cantine scolaire »). */
    #[ORM\Column(type: Types::STRING, length: 100, nullable: true)]
    #[Groups(['customer:read', 'customer:write'])]
    #[Assert\Length(max: 100)]
    private ?string $typeDetail = null;

    #[ORM\Column(type: Types::STRING, length: 100, nullable: true)]
    #[Groups(['customer:read', 'customer:write'])]
    private ?string $district = null;

    #[ORM\Column(type: Types::STRING, length: 25, nullable: true)]
    #[Groups(['customer:read', 'customer:write'])]
    private ?string $phone = null;

    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['customer:read', 'customer:write'])]
    #[Assert\PositiveOrZero]
    private int $creditLimit = 0;

    /** Cache : somme de ecriture_client.montant (FCFA dus). */
    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['customer:read'])]
    private int $moneyBalance = 0;

    /** Cache : somme de ecriture_client.casiers (casiers dus). */
    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['customer:read'])]
    private int $crateBalance = 0;

    #[ORM\Column(type: Types::DATE_IMMUTABLE, nullable: true)]
    #[Groups(['customer:read'])]
    private ?\DateTimeImmutable $oldestDebtAt = null;

    public function getName(): ?string
    {
        return $this->name;
    }

    public function setName(?string $name): static
    {
        $this->name = $name;

        return $this;
    }

    public function getType(): CustomerType
    {
        return $this->type;
    }

    public function setType(CustomerType $type): static
    {
        $this->type = $type;

        return $this;
    }

    public function getDistrict(): ?string
    {
        return $this->district;
    }

    public function setDistrict(?string $district): static
    {
        $this->district = $district;

        return $this;
    }

    public function getTypeDetail(): ?string
    {
        return $this->typeDetail;
    }

    public function setTypeDetail(?string $typeDetail): static
    {
        $this->typeDetail = null === $typeDetail || '' === trim($typeDetail) ? null : trim($typeDetail);

        return $this;
    }

    public function getPhone(): ?string
    {
        return $this->phone;
    }

    public function setPhone(?string $phone): static
    {
        $this->phone = $phone;

        return $this;
    }

    public function getCreditLimit(): int
    {
        return $this->creditLimit;
    }

    public function setCreditLimit(int $creditLimit): static
    {
        $this->creditLimit = $creditLimit;

        return $this;
    }

    public function getMoneyBalance(): int
    {
        return $this->moneyBalance;
    }

    public function getCrateBalance(): int
    {
        return $this->crateBalance;
    }

    public function getOldestDebtAt(): ?\DateTimeImmutable
    {
        return $this->oldestDebtAt;
    }

    /** Réservé à ClientLedgerService (cache recalculé depuis le journal). */
    public function updateBalances(int $argent, int $crates, ?\DateTimeImmutable $plusAncienneDette): void
    {
        $this->moneyBalance = $argent;
        $this->crateBalance = $crates;
        $this->oldestDebtAt = $plusAncienneDette;
        $this->touch();
    }

    /** Jours depuis la plus ancienne dette non soldée. */
    #[Groups(['customer:read'])]
    public function getDaysLate(): int
    {
        if (null === $this->oldestDebtAt || $this->moneyBalance <= 0) {
            return 0;
        }

        return max(0, (int) $this->oldestDebtAt->diff(new \DateTimeImmutable('today'))->days);
    }

    /** a_jour | retard | plafond_depasse (maquette clients.html). */
    #[Groups(['customer:read'])]
    public function getState(): string
    {
        if ($this->creditLimit > 0 && $this->moneyBalance > $this->creditLimit) {
            return 'credit_limit_exceeded';
        }
        if ($this->getDaysLate() > 10) {
            return 'retard';
        }

        return 'a_jour';
    }

    #[Groups(['customer:read'])]
    public function getAvailableCredit(): int
    {
        return max(0, $this->creditLimit - $this->moneyBalance);
    }
}
