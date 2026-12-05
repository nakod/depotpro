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
use ApiPlatform\Metadata\QueryParameter;
use App\Dto\PurchaseReceiptInput;
use App\Dto\PurchaseReceiptValidationInput;
use App\Enum\ReceiptStatus;
use App\Repository\PurchaseReceiptRepository;
use App\State\Processor\PurchaseReceiptProcessor;
use App\State\Processor\PurchaseReceiptValidationProcessor;
use Doctrine\Common\Collections\ArrayCollection;
use Doctrine\Common\Collections\Collection;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;

/**
 * Réception fournisseur avec comptage à l'aveugle : le magasinier saisit ce
 * qu'il compte ; les quantités facturées (saisies par le gérant à la
 * validation) ne lui sont jamais renvoyées (groupe reception:gerant).
 * Le stock n'est mis à jour qu'à la validation.
 */
#[ORM\Table(name: 'dp_purchase_receipt')]
#[ORM\Entity(repositoryClass: PurchaseReceiptRepository::class)]
#[ApiResource(
    operations: [
        new GetCollection(),
        new Get(),
        new Post(input: PurchaseReceiptInput::class, processor: PurchaseReceiptProcessor::class, security: "is_granted('ROLE_STOREKEEPER')"),
        new Post(uriTemplate: '/purchase_receipts/{id}/validate', input: PurchaseReceiptValidationInput::class,
            processor: PurchaseReceiptValidationProcessor::class, security: "is_granted('ROLE_MANAGER')", status: 200, name: 'receipt_validate',
            normalizationContext: ['groups' => ['receipt:read', 'operation:read', 'id'], 'item_uri_template' => '/purchase_receipts/{id}']),
    ],
    normalizationContext: ['groups' => ['receipt:read', 'operation:read', 'id']],
    order: ['occurredAt' => 'DESC'],
    security: "is_granted('ROLE_STOREKEEPER')",
    parameters: [
        'number' => new QueryParameter(filter: new PartialSearchFilter(), property: 'number'),
        'supplier' => new QueryParameter(filter: new IriFilter(), property: 'supplier'),
        'status' => new QueryParameter(filter: new ExactFilter(), property: 'status'),
        'occurredAt' => new QueryParameter(filter: new DateFilter(), property: 'occurredAt'),
    ],
)]
class PurchaseReceipt extends BaseEntity implements OperationInterface
{
    use OperationTrait;

    #[ORM\Column(type: Types::STRING, length: 20)]
    #[Groups(['receipt:read'])]
    private ?string $number = null;

    #[ORM\ManyToOne(targetEntity: Supplier::class)]
    #[ORM\JoinColumn(nullable: true)]
    #[Groups(['receipt:read'])]
    private ?Supplier $supplier = null;

    #[ORM\Column(type: Types::STRING, length: 50, nullable: true)]
    #[Groups(['receipt:read'])]
    private ?string $deliveryNoteNumber = null;

    #[ORM\Column(type: Types::STRING, length: 50, nullable: true)]
    #[Groups(['receipt:read'])]
    private ?string $orderNumber = null;

    #[ORM\Column(type: Types::STRING, length: 50, nullable: true)]
    #[Groups(['receipt:read'])]
    private ?string $invoiceNumber = null;

    #[ORM\ManyToOne(targetEntity: MediaObject::class)]
    #[ORM\JoinColumn(nullable: true, onDelete: 'SET NULL')]
    #[Groups(['receipt:read'])]
    private ?MediaObject $document = null;

    #[ORM\Column(type: Types::STRING, length: 20, nullable: true)]
    #[Groups(['receipt:read'])]
    private ?string $truckPlate = null;

    /** Casiers vides remis au chauffeur. */
    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['receipt:read'])]
    private int $returnedEmpty = 0;

    /** Vides manquants × consigne (calculé à la validation). */
    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['receipt:manager'])]
    private int $depositAmount = 0;

    /** Montant marchandise au prix d'achat (calculé à la validation). */
    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['receipt:manager'])]
    private int $goodsAmount = 0;

    #[ORM\Column(type: Types::STRING, length: 20, enumType: ReceiptStatus::class)]
    #[Groups(['receipt:read'])]
    private ReceiptStatus $status = ReceiptStatus::COUNTED;

    #[ORM\Column(type: Types::TEXT, nullable: true)]
    #[Groups(['receipt:read'])]
    private ?string $comment = null;

    #[ORM\ManyToOne(targetEntity: User::class)]
    #[ORM\JoinColumn(nullable: true, onDelete: 'SET NULL')]
    private ?User $validatedBy = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE, nullable: true)]
    #[Groups(['receipt:read'])]
    private ?\DateTimeImmutable $validatedAt = null;

    /** @var Collection<int, LigneReception> */
    #[ORM\OneToMany(targetEntity: PurchaseReceiptLine::class, mappedBy: 'receipt', cascade: ['persist'])]
    #[Groups(['receipt:read'])]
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

    public function getSupplier(): ?Supplier
    {
        return $this->supplier;
    }

    public function setSupplier(?Supplier $supplier): static
    {
        $this->supplier = $supplier;

        return $this;
    }

    public function getDeliveryNoteNumber(): ?string
    {
        return $this->deliveryNoteNumber;
    }

    public function setDeliveryNoteNumber(?string $deliveryNoteNumber): static
    {
        $this->deliveryNoteNumber = $deliveryNoteNumber;

        return $this;
    }

    public function getOrderNumber(): ?string
    {
        return $this->orderNumber;
    }

    public function setOrderNumber(?string $orderNumber): static
    {
        $this->orderNumber = $orderNumber;

        return $this;
    }

    public function getInvoiceNumber(): ?string
    {
        return $this->invoiceNumber;
    }

    public function setInvoiceNumber(?string $invoiceNumber): static
    {
        $this->invoiceNumber = $invoiceNumber;

        return $this;
    }

    public function getDocument(): ?MediaObject
    {
        return $this->document;
    }

    public function setDocument(?MediaObject $document): static
    {
        $this->document = $document;

        return $this;
    }

    public function getTruckPlate(): ?string
    {
        return $this->truckPlate;
    }

    public function setTruckPlate(?string $truckPlate): static
    {
        $this->truckPlate = $truckPlate;

        return $this;
    }

    public function getReturnedEmpty(): int
    {
        return $this->returnedEmpty;
    }

    public function setReturnedEmpty(int $returnedEmpty): static
    {
        $this->returnedEmpty = $returnedEmpty;

        return $this;
    }

    public function getDepositAmount(): int
    {
        return $this->depositAmount;
    }

    public function getGoodsAmount(): int
    {
        return $this->goodsAmount;
    }

    #[Groups(['receipt:manager'])]
    public function getTotalAmount(): int
    {
        return $this->goodsAmount + $this->depositAmount;
    }

    public function getStatus(): ReceiptStatus
    {
        return $this->status;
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

    public function validate(User $par, int $goodsAmount, int $depositAmount): void
    {
        $this->validatedBy = $par;
        $this->validatedAt = new \DateTimeImmutable();
        $this->goodsAmount = $goodsAmount;
        $this->depositAmount = $depositAmount;
        $this->status = ReceiptStatus::VALIDATED;
    }

    public function getValidatedBy(): ?User
    {
        return $this->validatedBy;
    }

    public function getValidatedAt(): ?\DateTimeImmutable
    {
        return $this->validatedAt;
    }

    #[Groups(['receipt:read'])]
    public function getCountedByName(): ?string
    {
        return $this->user?->getFullName();
    }

    #[Groups(['receipt:read'])]
    public function getValidatedByName(): ?string
    {
        return $this->validatedBy?->getFullName();
    }

    #[Groups(['receipt:read'])]
    public function getTotalCountedCrates(): int
    {
        return array_sum(array_map(static fn (PurchaseReceiptLine $l) => $l->getCountedQuantity(), $this->lines->toArray()));
    }

    /** @return Collection<int, LigneReception> */
    public function getLines(): Collection
    {
        return $this->lines;
    }

    public function addLine(PurchaseReceiptLine $line): static
    {
        if (!$this->lines->contains($line)) {
            $this->lines->add($line);
            $line->setReceipt($this);
        }

        return $this;
    }
}
