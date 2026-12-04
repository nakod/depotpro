<?php

namespace App\Entity;

use ApiPlatform\Doctrine\Orm\Filter\DateFilter;
use ApiPlatform\Doctrine\Orm\Filter\ExactFilter;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Link;
use ApiPlatform\Metadata\QueryParameter;
use App\Enum\LedgerEntryType;
use App\Repository\CustomerLedgerEntryRepository;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;

/**
 * Compte d'un client : + le client doit plus, − il a payé ou rendu.
 * AJOUT SEUL ; écrit uniquement par App\Service\ClientLedgerService.
 */
#[ORM\Table(name: 'dp_customer_ledger_entry')]
#[ORM\Index(name: 'IDX_LEDGER_CUSTOMER', columns: ['customer_id', 'occurred_at'])]
#[ORM\Entity(repositoryClass: CustomerLedgerEntryRepository::class)]
#[ApiResource(
    operations: [
        new GetCollection(
            uriTemplate: '/customers/{customerId}/entries',
            uriVariables: ['customerId' => new Link(toProperty: 'customer', fromClass: Customer::class)],
            security: "is_granted('ROLE_SELLER')",
        ),
    ],
    normalizationContext: ['groups' => ['entry:read', 'id']],
    order: ['occurredAt' => 'DESC'],
    parameters: [
        'type' => new QueryParameter(filter: new ExactFilter(), property: 'type'),
        'occurredAt' => new QueryParameter(filter: new DateFilter(), property: 'occurredAt'),
    ],
)]
class CustomerLedgerEntry extends BaseEntity implements OperationInterface
{
    use OperationTrait;

    #[ORM\ManyToOne(targetEntity: Customer::class)]
    #[ORM\JoinColumn(nullable: false)]
    private ?Customer $customer = null;

    #[ORM\Column(type: Types::STRING, length: 30, enumType: LedgerEntryType::class)]
    #[Groups(['entry:read'])]
    private LedgerEntryType $type;

    /** FCFA : + dû, − payé. */
    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['entry:read'])]
    private int $amount = 0;

    /** Casiers : + dus, − rendus. */
    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['entry:read'])]
    private int $crates = 0;

    #[ORM\Column(type: Types::STRING, length: 30, nullable: true)]
    #[Groups(['entry:read'])]
    private ?string $sourceType = null;

    #[ORM\Column(type: Types::STRING, length: 36, nullable: true)]
    #[Groups(['entry:read'])]
    private ?string $sourceId = null;

    #[ORM\Column(type: Types::STRING, length: 255, nullable: true)]
    #[Groups(['entry:read'])]
    private ?string $label = null;

    public function __construct(Customer $customer, LedgerEntryType $type, int $amount, int $crates)
    {
        parent::__construct();
        $this->customer = $customer;
        $this->type = $type;
        $this->amount = $amount;
        $this->crates = $crates;
    }

    public function getCustomer(): ?Customer
    {
        return $this->customer;
    }

    public function getType(): LedgerEntryType
    {
        return $this->type;
    }

    public function getAmount(): int
    {
        return $this->amount;
    }

    public function getCrates(): int
    {
        return $this->crates;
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

    #[Groups(['entry:read'])]
    public function getDate(): ?\DateTimeImmutable
    {
        return $this->occurredAt;
    }
}
