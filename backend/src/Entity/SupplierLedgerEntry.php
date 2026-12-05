<?php

namespace App\Entity;

use ApiPlatform\Doctrine\Orm\Filter\DateFilter;
use ApiPlatform\Doctrine\Orm\Filter\ExactFilter;
use ApiPlatform\Doctrine\Orm\Filter\IriFilter;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\QueryParameter;
use App\Enum\SupplierLedgerEntryType;
use App\Repository\SupplierLedgerEntryRepository;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;

/**
 * Compte fournisseur (même principe que le compte client) : montant signé,
 * + = le dépôt doit plus, − = il a payé. Ajout seul, écrit par
 * SupplierLedgerService.
 */
#[ORM\Table(name: 'dp_supplier_ledger_entry')]
#[ORM\Index(name: 'IDX_SUPPLIER_LEDGER_SITE', columns: ['site_id', 'occurred_at'])]
#[ORM\Entity(repositoryClass: SupplierLedgerEntryRepository::class)]
#[ApiResource(
    operations: [new GetCollection(), new Get()],
    normalizationContext: ['groups' => ['supplier_ledger:read', 'id']],
    order: ['occurredAt' => 'DESC'],
    security: "is_granted('ROLE_MANAGER')",
    parameters: [
        'supplier' => new QueryParameter(filter: new IriFilter(), property: 'supplier'),
        'type' => new QueryParameter(filter: new ExactFilter(), property: 'type'),
        'occurredAt' => new QueryParameter(filter: new DateFilter(), property: 'occurredAt'),
    ],
)]
class SupplierLedgerEntry extends BaseEntity implements SiteScopedInterface
{
    use SiteScopedTrait;

    #[ORM\ManyToOne(targetEntity: Supplier::class)]
    #[ORM\JoinColumn(nullable: false)]
    #[Groups(['supplier_ledger:read'])]
    private ?Supplier $supplier = null;

    #[ORM\Column(type: Types::STRING, length: 20, enumType: SupplierLedgerEntryType::class)]
    #[Groups(['supplier_ledger:read'])]
    private SupplierLedgerEntryType $type = SupplierLedgerEntryType::ADJUSTMENT;

    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['supplier_ledger:read'])]
    private int $amount = 0;

    #[ORM\ManyToOne(targetEntity: PurchaseReceipt::class)]
    #[ORM\JoinColumn(nullable: true, onDelete: 'SET NULL')]
    #[Groups(['supplier_ledger:read'])]
    private ?PurchaseReceipt $purchaseReceipt = null;

    #[ORM\ManyToOne(targetEntity: SupplierPayment::class)]
    #[ORM\JoinColumn(nullable: true, onDelete: 'SET NULL')]
    #[Groups(['supplier_ledger:read'])]
    private ?SupplierPayment $supplierPayment = null;

    #[ORM\ManyToOne(targetEntity: User::class)]
    #[ORM\JoinColumn(nullable: true, onDelete: 'SET NULL')]
    #[Groups(['supplier_ledger:read'])]
    private ?User $createdBy = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    #[Groups(['supplier_ledger:read'])]
    private \DateTimeImmutable $occurredAt;

    public function __construct(Supplier $supplier, Site $site, SupplierLedgerEntryType $type, int $amount, ?\DateTimeImmutable $occurredAt = null)
    {
        parent::__construct();
        $this->supplier = $supplier;
        $this->site = $site;
        $this->type = $type;
        $this->amount = $amount;
        $this->occurredAt = $occurredAt ?? new \DateTimeImmutable();
    }

    public function getSupplier(): ?Supplier
    {
        return $this->supplier;
    }

    public function getType(): SupplierLedgerEntryType
    {
        return $this->type;
    }

    #[Groups(['supplier_ledger:read'])]
    public function getTypeLabel(): string
    {
        return $this->type->label();
    }

    public function getAmount(): int
    {
        return $this->amount;
    }

    public function getPurchaseReceipt(): ?PurchaseReceipt
    {
        return $this->purchaseReceipt;
    }

    public function setPurchaseReceipt(?PurchaseReceipt $purchaseReceipt): static
    {
        $this->purchaseReceipt = $purchaseReceipt;

        return $this;
    }

    public function getSupplierPayment(): ?SupplierPayment
    {
        return $this->supplierPayment;
    }

    public function setSupplierPayment(?SupplierPayment $supplierPayment): static
    {
        $this->supplierPayment = $supplierPayment;

        return $this;
    }

    public function getCreatedBy(): ?User
    {
        return $this->createdBy;
    }

    public function setCreatedBy(?User $createdBy): static
    {
        $this->createdBy = $createdBy;

        return $this;
    }

    public function getOccurredAt(): \DateTimeImmutable
    {
        return $this->occurredAt;
    }
}
