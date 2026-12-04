<?php

namespace App\Entity;

use ApiPlatform\Doctrine\Orm\Filter\ExactFilter;
use ApiPlatform\Doctrine\Orm\Filter\IriFilter;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Post;
use ApiPlatform\Metadata\QueryParameter;
use App\Dto\SyncBatch;
use App\Enum\SyncOperationStatus;
use App\Repository\SyncOperationRepository;
use App\State\Processor\SyncProcessor;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Uid\Uuid;

/**
 * Opération reçue d'un appareil : garantit qu'une opération envoyée deux fois
 * n'est traitée qu'une fois (identifiant choisi par l'appareil).
 */
#[ORM\Table(name: 'dp_sync_operation')]
#[ORM\Index(name: 'IDX_SYNC_DEVICE', columns: ['device_id', 'status'])]
#[ORM\Entity(repositoryClass: SyncOperationRepository::class)]
#[ApiResource(
    operations: [
        new Post(uriTemplate: '/sync', input: SyncBatch::class, processor: SyncProcessor::class, output: false,
            security: "is_granted('ROLE_USER')", status: 200, name: 'sync'),
        new GetCollection(uriTemplate: '/sync_operations', security: "is_granted('ROLE_MANAGER')"),
        new GetCollection(uriTemplate: '/admin/sync', security: "is_granted('ROLE_SUPER_ADMIN')", name: 'admin_sync'),
    ],
    normalizationContext: ['groups' => ['sync:read', 'id']],
    order: ['receivedAt' => 'DESC'],
    parameters: [
        'status' => new QueryParameter(filter: new ExactFilter(), property: 'status'),
        'type' => new QueryParameter(filter: new ExactFilter(), property: 'type'),
        'device' => new QueryParameter(filter: new IriFilter(), property: 'device'),
    ],
)]
class SyncOperation extends BaseEntity implements SiteScopedInterface
{
    use SiteScopedTrait;

    #[ORM\ManyToOne(targetEntity: Device::class)]
    #[ORM\JoinColumn(nullable: true, onDelete: 'SET NULL')]
    #[Groups(['sync:read'])]
    private ?Device $device = null;

    #[ORM\ManyToOne(targetEntity: User::class)]
    #[ORM\JoinColumn(nullable: true, onDelete: 'SET NULL')]
    private ?User $user = null;

    #[ORM\Column(type: Types::STRING, length: 40)]
    #[Groups(['sync:read'])]
    private string $type;

    #[ORM\Column(type: Types::JSON)]
    #[Groups(['sync:read'])]
    private array $payload = [];

    #[ORM\Column(type: Types::STRING, length: 20, enumType: SyncOperationStatus::class)]
    #[Groups(['sync:read'])]
    private SyncOperationStatus $status = SyncOperationStatus::APPLIED;

    #[ORM\Column(type: Types::TEXT, nullable: true)]
    #[Groups(['sync:read'])]
    private ?string $message = null;

    /** Identifiant de la ressource créée (vente, paiement…). */
    #[ORM\Column(type: Types::STRING, length: 36, nullable: true)]
    #[Groups(['sync:read'])]
    private ?string $resourceId = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE, nullable: true)]
    #[Groups(['sync:read'])]
    private ?\DateTimeImmutable $occurredAt = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    #[Groups(['sync:read'])]
    private \DateTimeImmutable $receivedAt;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE, nullable: true)]
    #[Groups(['sync:read'])]
    private ?\DateTimeImmutable $processedAt = null;

    public function __construct(Uuid $id, string $type, array $payload)
    {
        parent::__construct($id);
        $this->type = $type;
        $this->payload = $payload;
        $this->receivedAt = new \DateTimeImmutable();
    }

    public function getDevice(): ?Device
    {
        return $this->device;
    }

    public function setDevice(?Device $device): static
    {
        $this->device = $device;

        return $this;
    }

    public function getUser(): ?User
    {
        return $this->user;
    }

    public function setUser(?User $user): static
    {
        $this->user = $user;

        return $this;
    }

    #[Groups(['sync:read'])]
    public function getUserName(): ?string
    {
        return $this->user?->getFullName();
    }

    public function getType(): string
    {
        return $this->type;
    }

    public function getPayload(): array
    {
        return $this->payload;
    }

    public function getStatus(): SyncOperationStatus
    {
        return $this->status;
    }

    public function getMessage(): ?string
    {
        return $this->message;
    }

    public function getResourceId(): ?string
    {
        return $this->resourceId;
    }

    public function getOccurredAt(): ?\DateTimeImmutable
    {
        return $this->occurredAt;
    }

    public function setOccurredAt(?\DateTimeImmutable $occurredAt): static
    {
        $this->occurredAt = $occurredAt;

        return $this;
    }

    public function getReceivedAt(): \DateTimeImmutable
    {
        return $this->receivedAt;
    }

    public function getProcessedAt(): ?\DateTimeImmutable
    {
        return $this->processedAt;
    }

    public function markProcessed(SyncOperationStatus $status, ?string $message = null, ?string $resourceId = null): void
    {
        $this->status = $status;
        $this->message = $message;
        $this->resourceId = $resourceId;
        $this->processedAt = new \DateTimeImmutable();
    }

    /** Résultat renvoyé à l'appareil. */
    public function result(): array
    {
        return [
            'id' => $this->id->toRfc4122(),
            'type' => $this->type,
            'status' => $this->status->value,
            'message' => $this->message,
            'resourceId' => $this->resourceId,
        ];
    }
}
