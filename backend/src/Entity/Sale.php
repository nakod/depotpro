<?php

namespace App\Entity;

use ApiPlatform\Doctrine\Orm\Filter\DateFilter;
use ApiPlatform\Doctrine\Orm\Filter\ExactFilter;
use ApiPlatform\Doctrine\Orm\Filter\IriFilter;
use ApiPlatform\Doctrine\Orm\Filter\PartialSearchFilter;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Post;
use ApiPlatform\Metadata\ApiProperty;
use ApiPlatform\Metadata\QueryParameter;
use App\Doctrine\Filter\SalePaymentModeFilter;
use App\Dto\CancellationInput;
use App\Dto\SaleInput;
use App\Enum\CrateMode;
use App\Enum\SaleStatus;
use App\Repository\SaleRepository;
use App\State\Processor\SaleCancellationProcessor;
use App\State\Processor\SaleProcessor;
use Doctrine\Common\Collections\ArrayCollection;
use Doctrine\Common\Collections\Collection;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;

/**
 * Ticket de vente. Jamais supprimé : une annulation (gérant) écrit les
 * mouvements inverses. Les montants sont recalculés par le serveur
 * (App\Service\VenteService), quels que soient ceux envoyés.
 */
#[ORM\Table(name: 'dp_sale')]
#[ORM\UniqueConstraint(name: 'UNIQ_SALE_NUMBER', columns: ['site_id', 'number'])]
#[ORM\Index(name: 'IDX_SALE_OCCURRED', columns: ['site_id', 'occurred_at'])]
#[ORM\Entity(repositoryClass: SaleRepository::class)]
#[ApiResource(
    operations: [
        new GetCollection(),
        new Get(),
        new Post(input: SaleInput::class, processor: SaleProcessor::class, security: "is_granted('ROLE_SELLER')"),
        new Post(uriTemplate: '/sales/{id}/cancel', input: CancellationInput::class, processor: SaleCancellationProcessor::class,
            security: "is_granted('ROLE_MANAGER')", status: 200, name: 'sale_cancel',
            normalizationContext: ['groups' => ['sale:read', 'operation:read', 'id'], 'item_uri_template' => '/sales/{id}']),
    ],
    normalizationContext: ['groups' => ['sale:read', 'operation:read', 'id']],
    order: ['occurredAt' => 'DESC'],
    security: "is_granted('ROLE_SELLER')",
    parameters: [
        'number' => new QueryParameter(filter: new PartialSearchFilter(), property: 'number'),
        'customer' => new QueryParameter(filter: new IriFilter(), property: 'customer'),
        'cashSession' => new QueryParameter(filter: new IriFilter(), property: 'cashSession'),
        'seller' => new QueryParameter(filter: new IriFilter(), property: 'user'),
        'paymentMethod' => new QueryParameter(filter: SalePaymentModeFilter::class, property: 'paymentMethod'),
        'status' => new QueryParameter(filter: new ExactFilter(), property: 'status'),
        'occurredAt' => new QueryParameter(filter: new DateFilter(), property: 'occurredAt'),
    ],
)]
class Sale extends BaseEntity implements OperationInterface
{
    use OperationTrait;

    /** C1-000231 : préfixe de l'appareil + compteur. */
    #[ORM\Column(type: Types::STRING, length: 20)]
    #[Groups(['sale:read', 'payment:read'])]
    private ?string $number = null;

    #[ORM\ManyToOne(targetEntity: CashSession::class)]
    #[ORM\JoinColumn(nullable: true, onDelete: 'SET NULL')]
    #[ApiProperty(readableLink: false)]
    #[Groups(['sale:read'])]
    private ?CashSession $cashSession = null;

    /** Null = client comptoir. */
    #[ORM\ManyToOne(targetEntity: Customer::class)]
    #[ORM\JoinColumn(nullable: true)]
    #[Groups(['sale:read'])]
    private ?Customer $customer = null;

    /** @var Collection<int, LigneVente> */
    #[ORM\OneToMany(targetEntity: SaleLine::class, mappedBy: 'sale', cascade: ['persist'], orphanRemoval: false)]
    #[Groups(['sale:read'])]
    private Collection $lines;

    /** @var Collection<int, Paiement> */
    #[ORM\OneToMany(targetEntity: Payment::class, mappedBy: 'sale', cascade: ['persist'])]
    #[Groups(['sale:read'])]
    private Collection $payments;

    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['sale:read'])]
    private int $subtotal = 0;

    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['sale:read'])]
    private int $depositedCrates = 0;

    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['sale:read'])]
    private int $returnedEmpty = 0;

    #[ORM\Column(type: Types::STRING, length: 20, enumType: CrateMode::class)]
    #[Groups(['sale:read'])]
    private CrateMode $crateMode = CrateMode::PAY_DEPOSIT;

    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['sale:read'])]
    private int $depositAmount = 0;

    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['sale:read'])]
    private int $total = 0;

    #[ORM\Column(type: Types::STRING, length: 20, enumType: SaleStatus::class)]
    #[Groups(['sale:read'])]
    private SaleStatus $status = SaleStatus::VALID;

    #[ORM\ManyToOne(targetEntity: User::class)]
    #[ORM\JoinColumn(nullable: true, onDelete: 'SET NULL')]
    private ?User $cancelledBy = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE, nullable: true)]
    #[Groups(['sale:read'])]
    private ?\DateTimeImmutable $cancelledAt = null;

    #[ORM\Column(type: Types::STRING, length: 255, nullable: true)]
    #[Groups(['sale:read'])]
    private ?string $cancellationReason = null;

    /** Motif saisi par le gérant pour dépasser le plafond de crédit. */
    #[ORM\Column(type: Types::STRING, length: 255, nullable: true)]
    #[Groups(['sale:read'])]
    private ?string $overrideReason = null;

    public function __construct(?\Symfony\Component\Uid\Uuid $id = null)
    {
        parent::__construct($id);
        $this->lines = new ArrayCollection();
        $this->payments = new ArrayCollection();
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

    public function getCashSession(): ?CashSession
    {
        return $this->cashSession;
    }

    public function setCashSession(?CashSession $cashSession): static
    {
        $this->cashSession = $cashSession;

        return $this;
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

    #[Groups(['sale:read'])]
    public function getCustomerName(): string
    {
        return $this->customer?->getName() ?? 'Comptoir';
    }

    /** @return Collection<int, LigneVente> */
    public function getLines(): Collection
    {
        return $this->lines;
    }

    public function addLine(SaleLine $line): static
    {
        if (!$this->lines->contains($line)) {
            $this->lines->add($line);
            $line->setSale($this);
        }

        return $this;
    }

    /** @return Collection<int, Paiement> */
    public function getPayments(): Collection
    {
        return $this->payments;
    }

    public function addPayment(Payment $payment): static
    {
        if (!$this->payments->contains($payment)) {
            $this->payments->add($payment);
            $payment->setSale($this);
        }

        return $this;
    }

    /** Résumé des modes de paiement (« Espèces », « Crédit »…). */
    #[Groups(['sale:read'])]
    public function getPaymentMethod(): ?string
    {
        $modes = [];
        foreach ($this->payments as $p) {
            $modes[$p->getMode()->value] = true;
        }

        return [] === $modes ? null : implode('+', array_keys($modes));
    }

    #[Groups(['sale:read'])]
    public function getItems(): string
    {
        return implode(', ', array_map(static fn (SaleLine $l) => $l->getQuantity().' × '.$l->getProduct()?->getName(), $this->lines->toArray()));
    }

    public function getSubtotal(): int
    {
        return $this->subtotal;
    }

    public function getDepositedCrates(): int
    {
        return $this->depositedCrates;
    }

    public function getReturnedEmpty(): int
    {
        return $this->returnedEmpty;
    }

    public function getCrateMode(): CrateMode
    {
        return $this->crateMode;
    }

    public function getDepositAmount(): int
    {
        return $this->depositAmount;
    }

    public function getTotal(): int
    {
        return $this->total;
    }

    /** Réservé à VenteService. */
    public function setAmounts(int $subtotal, int $depositedCrates, int $returnedEmpty, CrateMode $mode, int $depositAmount): void
    {
        $this->subtotal = $subtotal;
        $this->depositedCrates = $depositedCrates;
        $this->returnedEmpty = $returnedEmpty;
        $this->crateMode = $mode;
        $this->depositAmount = $depositAmount;
        $this->total = $subtotal + $depositAmount;
    }

    #[Groups(['sale:read'])]
    public function getMissingCrates(): int
    {
        return max(0, $this->depositedCrates - $this->returnedEmpty);
    }

    public function getStatus(): SaleStatus
    {
        return $this->status;
    }

    public function isCancelled(): bool
    {
        return SaleStatus::CANCELLED === $this->status;
    }

    public function cancel(User $par, string $reason): void
    {
        $this->status = SaleStatus::CANCELLED;
        $this->cancelledBy = $par;
        $this->cancelledAt = new \DateTimeImmutable();
        $this->cancellationReason = $reason;
    }

    public function getCancelledBy(): ?User
    {
        return $this->cancelledBy;
    }

    public function getCancelledAt(): ?\DateTimeImmutable
    {
        return $this->cancelledAt;
    }

    public function getCancellationReason(): ?string
    {
        return $this->cancellationReason;
    }

    public function getOverrideReason(): ?string
    {
        return $this->overrideReason;
    }

    public function setOverrideReason(?string $reason): static
    {
        $this->overrideReason = $reason;

        return $this;
    }

    #[Groups(['sale:read'])]
    public function getSellerName(): ?string
    {
        return $this->user?->getFullName();
    }
}
