<?php

namespace App\Entity;

use ApiPlatform\Doctrine\Orm\Filter\DateFilter;
use ApiPlatform\Doctrine\Orm\Filter\IriFilter;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Post;
use ApiPlatform\Metadata\QueryParameter;
use App\Dto\SupplierPaymentInput;
use App\Enum\PaymentMethod;
use App\Repository\SupplierPaymentRepository;
use App\State\Processor\SupplierPaymentProcessor;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;

/**
 * Paiement d'un achat fournisseur (hors caisse du caissier) : une ligne par
 * mode, avec référence mobile money ou virement facultative.
 */
#[ORM\Table(name: 'dp_supplier_payment')]
#[ORM\Entity(repositoryClass: SupplierPaymentRepository::class)]
#[ApiResource(
    operations: [
        new GetCollection(),
        new Get(),
        new Post(input: SupplierPaymentInput::class, processor: SupplierPaymentProcessor::class, security: "is_granted('ROLE_MANAGER')"),
    ],
    normalizationContext: ['groups' => ['supplier_payment:read', 'id']],
    order: ['occurredAt' => 'DESC'],
    security: "is_granted('ROLE_MANAGER')",
    parameters: [
        'supplier' => new QueryParameter(filter: new IriFilter(), property: 'supplier'),
        'purchaseReceipt' => new QueryParameter(filter: new IriFilter(), property: 'purchaseReceipt'),
        'occurredAt' => new QueryParameter(filter: new DateFilter(), property: 'occurredAt'),
    ],
)]
class SupplierPayment extends BaseEntity implements SiteScopedInterface
{
    use SiteScopedTrait;

    #[ORM\ManyToOne(targetEntity: Supplier::class)]
    #[ORM\JoinColumn(nullable: false)]
    #[Groups(['supplier_payment:read'])]
    private ?Supplier $supplier = null;

    #[ORM\ManyToOne(targetEntity: PurchaseReceipt::class)]
    #[ORM\JoinColumn(nullable: true, onDelete: 'SET NULL')]
    #[Groups(['supplier_payment:read'])]
    private ?PurchaseReceipt $purchaseReceipt = null;

    #[ORM\Column(type: Types::STRING, length: 20, enumType: PaymentMethod::class)]
    #[Groups(['supplier_payment:read'])]
    private PaymentMethod $mode;

    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['supplier_payment:read'])]
    private int $amount = 0;

    #[ORM\Column(type: Types::STRING, length: 100, nullable: true)]
    #[Groups(['supplier_payment:read'])]
    private ?string $externalReference = null;

    #[ORM\ManyToOne(targetEntity: User::class)]
    #[ORM\JoinColumn(nullable: true, onDelete: 'SET NULL')]
    #[Groups(['supplier_payment:read'])]
    private ?User $createdBy = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    #[Groups(['supplier_payment:read'])]
    private \DateTimeImmutable $occurredAt;

    public function __construct(Supplier $supplier, PaymentMethod $mode, int $amount, ?\DateTimeImmutable $occurredAt = null)
    {
        parent::__construct();
        $this->supplier = $supplier;
        $this->mode = $mode;
        $this->amount = $amount;
        $this->occurredAt = $occurredAt ?? new \DateTimeImmutable();
    }

    public function getSupplier(): ?Supplier
    {
        return $this->supplier;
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

    public function getMode(): PaymentMethod
    {
        return $this->mode;
    }

    public function getAmount(): int
    {
        return $this->amount;
    }

    public function getExternalReference(): ?string
    {
        return $this->externalReference;
    }

    public function setExternalReference(?string $externalReference): static
    {
        $this->externalReference = null !== $externalReference && '' !== trim($externalReference) ? trim($externalReference) : null;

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
