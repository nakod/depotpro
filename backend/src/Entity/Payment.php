<?php

namespace App\Entity;

use ApiPlatform\Doctrine\Orm\Filter\BooleanFilter;
use ApiPlatform\Doctrine\Orm\Filter\DateFilter;
use ApiPlatform\Doctrine\Orm\Filter\ExactFilter;
use ApiPlatform\Doctrine\Orm\Filter\IriFilter;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Post;
use ApiPlatform\Metadata\ApiProperty;
use ApiPlatform\Metadata\QueryParameter;
use App\Dto\PaymentInput;
use App\Enum\PaymentMethod;
use App\Enum\PaymentStatus;
use App\Repository\PaymentRepository;
use App\State\Processor\PaymentProcessor;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;

/**
 * Encaissement (d'une vente ou d'une créance). AJOUT SEUL : ni modification
 * ni suppression ; l'annulation d'une vente passe ses paiements à « annulé ».
 */
#[ORM\Table(name: 'dp_payment')]
#[ORM\Index(name: 'IDX_PAYMENT_SESSION', columns: ['cash_session_id'])]
#[ORM\Index(name: 'IDX_PAYMENT_REFERENCE', columns: ['external_reference'])]
#[ORM\Entity(repositoryClass: PaymentRepository::class)]
#[ApiResource(
    operations: [
        new GetCollection(),
        new Get(),
        // Encaissement d'une créance (sans vente).
        new Post(input: PaymentInput::class, processor: PaymentProcessor::class, security: "is_granted('ROLE_SELLER')"),
    ],
    normalizationContext: ['groups' => ['payment:read', 'operation:read', 'id']],
    order: ['occurredAt' => 'DESC'],
    security: "is_granted('ROLE_SELLER')",
    parameters: [
        'customer' => new QueryParameter(filter: new IriFilter(), property: 'customer'),
        'cashSession' => new QueryParameter(filter: new IriFilter(), property: 'cashSession'),
        'mode' => new QueryParameter(filter: new ExactFilter(), property: 'mode'),
        'reconciled' => new QueryParameter(filter: new BooleanFilter(), property: 'reconciled'),
        'occurredAt' => new QueryParameter(filter: new DateFilter(), property: 'occurredAt'),
    ],
)]
class Payment extends BaseEntity implements OperationInterface
{
    use OperationTrait;

    #[ORM\ManyToOne(targetEntity: Sale::class, inversedBy: 'payments')]
    #[ORM\JoinColumn(nullable: true)]
    private ?Sale $sale = null;

    #[ORM\ManyToOne(targetEntity: Customer::class)]
    #[ORM\JoinColumn(nullable: true)]
    #[Groups(['payment:read'])]
    private ?Customer $customer = null;

    #[ORM\ManyToOne(targetEntity: CashSession::class)]
    #[ORM\JoinColumn(nullable: true, onDelete: 'SET NULL')]
    #[ApiProperty(readableLink: false)]
    #[Groups(['payment:read'])]
    private ?CashSession $cashSession = null;

    #[ORM\Column(type: Types::STRING, length: 20, enumType: PaymentMethod::class)]
    #[Groups(['payment:read', 'sale:read'])]
    private PaymentMethod $mode;

    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['payment:read', 'sale:read'])]
    private int $amount;

    /** N° de transaction MoMo / Moov, pour le rapprochement. */
    #[ORM\Column(type: Types::STRING, length: 100, nullable: true)]
    #[Groups(['payment:read', 'sale:read'])]
    private ?string $externalReference = null;

    #[ORM\Column(type: Types::BOOLEAN)]
    #[Groups(['payment:read', 'sale:read'])]
    private bool $reconciled = false;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE, nullable: true)]
    #[Groups(['payment:read'])]
    private ?\DateTimeImmutable $reconciledAt = null;

    #[ORM\Column(type: Types::STRING, length: 20, enumType: PaymentStatus::class)]
    #[Groups(['payment:read', 'sale:read'])]
    private PaymentStatus $status = PaymentStatus::VALID;

    public function __construct(PaymentMethod $mode, int $amount, ?\Symfony\Component\Uid\Uuid $id = null)
    {
        parent::__construct($id);
        $this->mode = $mode;
        $this->amount = $amount;
    }

    public function getSale(): ?Sale
    {
        return $this->sale;
    }

    public function setSale(?Sale $sale): static
    {
        $this->sale = $sale;

        return $this;
    }

    #[Groups(['payment:read'])]
    public function getSaleNumber(): ?string
    {
        return $this->sale?->getNumber();
    }

    public function getCustomer(): ?Customer
    {
        return $this->customer;
    }

    public function setCustomer(?Customer $customer): static
    {
        $this->customer = $customer;

        return $this;
    }

    public function getCashSession(): ?CashSession
    {
        return $this->cashSession;
    }

    public function setCashSession(?CashSession $cashSession): static
    {
        $this->cashSession = $cashSession;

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

    public function isReconciled(): bool
    {
        return $this->reconciled;
    }

    public function reconcile(): void
    {
        $this->reconciled = true;
        $this->reconciledAt = new \DateTimeImmutable();
    }

    public function getReconciledAt(): ?\DateTimeImmutable
    {
        return $this->reconciledAt;
    }

    public function getStatus(): PaymentStatus
    {
        return $this->status;
    }

    public function cancel(): void
    {
        $this->status = PaymentStatus::CANCELLED;
    }

    public function isValid(): bool
    {
        return PaymentStatus::VALID === $this->status;
    }
}
