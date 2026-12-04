<?php

namespace App\Entity;

use ApiPlatform\Doctrine\Orm\Filter\DateFilter;
use ApiPlatform\Doctrine\Orm\Filter\ExactFilter;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Post;
use ApiPlatform\Metadata\QueryParameter;
use App\Dto\CashCloseInput;
use App\Dto\CashOpenInput;
use App\Enum\CashSessionStatus;
use App\Repository\CashSessionRepository;
use App\State\Processor\CashCloseProcessor;
use App\State\Processor\CashOpenProcessor;
use App\State\Processor\CashValidationProcessor;
use App\State\Provider\CurrentCashSessionProvider;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;

/**
 * Session de caisse d'un vendeur : fond, attendus par mode (calculés par le
 * serveur), compté, écart. Aucune vente ni paiement dans une session fermée.
 * Un vendeur ne voit que ses sessions (App\Doctrine\Extension\VendeurExtension).
 */
#[ORM\Table(name: 'dp_cash_session')]
#[ORM\Index(name: 'IDX_CASH_STATUS', columns: ['site_id', 'status'])]
#[ORM\Entity(repositoryClass: CashSessionRepository::class)]
#[ApiResource(
    shortName: 'SessionCaisse',
    operations: [
        new GetCollection(uriTemplate: '/cash_sessions'),
        new Get(uriTemplate: '/cash_sessions/{id}', requirements: ['id' => '[0-9a-fA-F-]{36}']),
        new Get(uriTemplate: '/cash_sessions/current', provider: CurrentCashSessionProvider::class, name: 'cash_current',
            normalizationContext: ['groups' => ['cash:read', 'operation:read', 'id'], 'item_uri_template' => '/cash_sessions/{id}']),
        new Post(uriTemplate: '/cash_sessions', input: CashOpenInput::class, processor: CashOpenProcessor::class,
            security: "is_granted('ROLE_SELLER')", name: 'cash_open'),
        new Post(uriTemplate: '/cash_sessions/{id}/close', input: CashCloseInput::class, processor: CashCloseProcessor::class,
            security: "is_granted('CASH_CLOSE', object)", status: 200, name: 'cash_close',
            normalizationContext: ['groups' => ['cash:read', 'operation:read', 'id'], 'item_uri_template' => '/cash_sessions/{id}']),
        new Post(uriTemplate: '/cash_sessions/{id}/validate', input: false, processor: CashValidationProcessor::class,
            security: "is_granted('ROLE_MANAGER')", status: 200, deserialize: false, name: 'cash_validate',
            normalizationContext: ['groups' => ['cash:read', 'operation:read', 'id'], 'item_uri_template' => '/cash_sessions/{id}']),
    ],
    normalizationContext: ['groups' => ['cash:read', 'operation:read', 'id']],
    order: ['openedAt' => 'DESC'],
    security: "is_granted('ROLE_SELLER')",
    parameters: [
        'status' => new QueryParameter(filter: new ExactFilter(), property: 'status'),
        'openedAt' => new QueryParameter(filter: new DateFilter(), property: 'openedAt'),
    ],
)]
class CashSession extends BaseEntity implements OperationInterface
{
    use OperationTrait;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    #[Groups(['cash:read'])]
    private \DateTimeImmutable $openedAt;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE, nullable: true)]
    #[Groups(['cash:read'])]
    private ?\DateTimeImmutable $closedAt = null;

    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['cash:read'])]
    private int $openingFloat = 0;

    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['cash:read'])]
    private int $expectedCash = 0;

    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['cash:read'])]
    private int $expectedMtn = 0;

    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['cash:read'])]
    private int $expectedMoov = 0;

    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['cash:read'])]
    private int $expectedTransfer = 0;

    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['cash:read'])]
    private int $totalCredit = 0;

    #[ORM\Column(type: Types::INTEGER, nullable: true)]
    #[Groups(['cash:read'])]
    private ?int $countedCash = null;

    #[ORM\Column(type: Types::INTEGER, nullable: true)]
    #[Groups(['cash:read'])]
    private ?int $discrepancy = null;

    #[ORM\Column(type: Types::TEXT, nullable: true)]
    #[Groups(['cash:read'])]
    private ?string $justification = null;

    #[ORM\Column(type: Types::STRING, length: 20, enumType: CashSessionStatus::class)]
    #[Groups(['cash:read'])]
    private CashSessionStatus $status = CashSessionStatus::OPEN;

    #[ORM\ManyToOne(targetEntity: User::class)]
    #[ORM\JoinColumn(nullable: true, onDelete: 'SET NULL')]
    private ?User $closedBy = null;

    #[ORM\ManyToOne(targetEntity: User::class)]
    #[ORM\JoinColumn(nullable: true, onDelete: 'SET NULL')]
    private ?User $validatedBy = null;

    public function __construct(?\Symfony\Component\Uid\Uuid $id = null)
    {
        parent::__construct($id);
        $this->openedAt = new \DateTimeImmutable();
    }

    #[Groups(['cash:read'])]
    public function getSellerName(): ?string
    {
        return $this->user?->getFullName();
    }

    public function getOpenedAt(): \DateTimeImmutable
    {
        return $this->openedAt;
    }

    public function setOpenedAt(\DateTimeImmutable $openedAt): static
    {
        $this->openedAt = $openedAt;

        return $this;
    }

    public function getClosedAt(): ?\DateTimeImmutable
    {
        return $this->closedAt;
    }

    public function getOpeningFloat(): int
    {
        return $this->openingFloat;
    }

    public function setOpeningFloat(int $openingFloat): static
    {
        $this->openingFloat = $openingFloat;

        return $this;
    }

    public function getExpectedCash(): int
    {
        return $this->expectedCash;
    }

    public function getExpectedMtn(): int
    {
        return $this->expectedMtn;
    }

    public function getExpectedMoov(): int
    {
        return $this->expectedMoov;
    }

    public function getExpectedTransfer(): int
    {
        return $this->expectedTransfer;
    }

    public function getTotalCredit(): int
    {
        return $this->totalCredit;
    }

    /** Réservé à CaisseService. */
    public function updateExpected(int $especes, int $mtn, int $moov, int $virement, int $credit): void
    {
        $this->expectedCash = $especes;
        $this->expectedMtn = $mtn;
        $this->expectedMoov = $moov;
        $this->expectedTransfer = $virement;
        $this->totalCredit = $credit;
    }

    public function getCountedCash(): ?int
    {
        return $this->countedCash;
    }

    public function getDiscrepancy(): ?int
    {
        return $this->discrepancy;
    }

    public function getJustification(): ?string
    {
        return $this->justification;
    }

    public function close(int $countedCash, ?string $justification, ?User $par, ?\DateTimeImmutable $le = null): void
    {
        $this->countedCash = $countedCash;
        $this->discrepancy = $countedCash - $this->expectedCash;
        $this->justification = $justification;
        $this->closedBy = $par;
        $this->closedAt = $le ?? new \DateTimeImmutable();
        $this->status = CashSessionStatus::CLOSED;
    }

    public function validate(User $par): void
    {
        $this->validatedBy = $par;
        $this->status = CashSessionStatus::VALIDATED;
    }

    public function getStatus(): CashSessionStatus
    {
        return $this->status;
    }

    public function isOuverte(): bool
    {
        return CashSessionStatus::OPEN === $this->status;
    }

    public function getClosedBy(): ?User
    {
        return $this->closedBy;
    }

    public function getValidatedBy(): ?User
    {
        return $this->validatedBy;
    }
}
