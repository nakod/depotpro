<?php

namespace App\Entity;

use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Delete;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Post;
use App\Dto\ImpersonationInput;
use App\Repository\ImpersonationSessionRepository;
use App\State\Processor\ImpersonationEndProcessor;
use App\State\Processor\ImpersonationStartProcessor;
use App\State\Provider\ImpersonationsProvider;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Uid\Uuid;

/**
 * Une session « se connecter en tant que » (modèle qoutur ImpersonationLog).
 * Les identifiants et noms des personnes sont gardés en clair : la trace
 * survit à la suppression d'un compte.
 */
#[ORM\Table(name: 'dp_impersonation_session')]
#[ORM\Index(name: 'IDX_IMP_SITE', columns: ['site_id'])]
#[ORM\Entity(repositoryClass: ImpersonationSessionRepository::class)]
#[ApiResource(
    operations: [
        new Post(uriTemplate: '/support/impersonations', input: ImpersonationInput::class,
            processor: ImpersonationStartProcessor::class, security: "is_granted('ROLE_IMPERSONATOR')",
            normalizationContext: ['groups' => ['impersonation:read', 'impersonation:token', 'id']], name: 'impersonation_start'),
        new Delete(uriTemplate: '/support/impersonations/{id}', processor: ImpersonationEndProcessor::class,
            provider: ImpersonationsProvider::class, security: 'is_granted(\'ROLE_USER\')', name: 'impersonation_end'),
        // Support : ses propres sessions.
        new GetCollection(uriTemplate: '/support/impersonations', provider: ImpersonationsProvider::class,
            security: "is_granted('ROLE_IMPERSONATOR')", name: 'impersonations_support'),
        // Super-admin : toutes.
        new GetCollection(uriTemplate: '/admin/impersonations', provider: ImpersonationsProvider::class,
            security: "is_granted('ROLE_SUPER_ADMIN')", name: 'impersonations_admin'),
        // Propriétaire : interventions faites sur son dépôt.
        new GetCollection(uriTemplate: '/impersonations', provider: ImpersonationsProvider::class,
            security: "is_granted('ROLE_OWNER')", name: 'impersonations_site'),
    ],
    normalizationContext: ['groups' => ['impersonation:read', 'id']],
    order: ['startsAt' => 'DESC'],
)]
class ImpersonationSession extends BaseEntity
{
    #[ORM\Column(type: UuidType::NAME)]
    private Uuid $impersonatorId;

    #[ORM\Column(type: Types::STRING, length: 200)]
    #[Groups(['impersonation:read'])]
    private string $impersonatorName;

    #[ORM\Column(type: UuidType::NAME)]
    private Uuid $targetId;

    #[ORM\Column(type: Types::STRING, length: 200)]
    #[Groups(['impersonation:read'])]
    private string $targetName;

    #[ORM\Column(type: Types::STRING, length: 30)]
    #[Groups(['impersonation:read'])]
    private string $targetRole;

    #[ORM\ManyToOne(targetEntity: Site::class)]
    #[ORM\JoinColumn(nullable: true, onDelete: 'SET NULL')]
    private ?Site $site = null;

    #[ORM\Column(type: Types::STRING, length: 255)]
    #[Groups(['impersonation:read'])]
    private string $reason;

    #[ORM\Column(type: Types::BOOLEAN)]
    #[Groups(['impersonation:read'])]
    private bool $writeAllowed = false;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    #[Groups(['impersonation:read'])]
    private \DateTimeImmutable $startsAt;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    #[Groups(['impersonation:read'])]
    private \DateTimeImmutable $expiresAt;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE, nullable: true)]
    #[Groups(['impersonation:read'])]
    private ?\DateTimeImmutable $endsAt = null;

    #[ORM\Column(type: Types::STRING, length: 45, nullable: true)]
    #[Groups(['impersonation:read'])]
    private ?string $ip = null;

    #[ORM\Column(type: Types::STRING, length: 255, nullable: true)]
    private ?string $userAgent = null;

    /** Jeton émis (réponse du POST uniquement, jamais stocké). */
    #[Groups(['impersonation:token'])]
    public ?string $token = null;

    public function __construct(User $impersonator, User $target, string $targetRole, ?Site $site, string $reason, bool $entry, int $ttl)
    {
        parent::__construct();
        $this->impersonatorId = $impersonator->getId();
        $this->impersonatorName = $impersonator->getFullName() ?: $impersonator->getUserIdentifier();
        $this->targetId = $target->getId();
        $this->targetName = $target->getFullName() ?: $target->getUserIdentifier();
        $this->targetRole = $targetRole;
        $this->site = $site;
        $this->reason = $reason;
        $this->writeAllowed = $entry;
        $this->startsAt = new \DateTimeImmutable();
        $this->expiresAt = $this->startsAt->modify(\sprintf('+%d seconds', $ttl));
    }

    public function getImpersonatorId(): Uuid
    {
        return $this->impersonatorId;
    }

    public function getImpersonatorName(): string
    {
        return $this->impersonatorName;
    }

    public function getTargetId(): Uuid
    {
        return $this->targetId;
    }

    #[Groups(['impersonation:read'])]
    public function getTargetUuid(): string
    {
        return $this->targetId->toRfc4122();
    }

    public function getTargetName(): string
    {
        return $this->targetName;
    }

    public function getTargetRole(): string
    {
        return $this->targetRole;
    }

    public function getSite(): ?Site
    {
        return $this->site;
    }

    #[Groups(['impersonation:read'])]
    public function getSiteName(): ?string
    {
        return $this->site?->getName();
    }

    public function getReason(): string
    {
        return $this->reason;
    }

    public function isWriteAllowed(): bool
    {
        return $this->writeAllowed;
    }

    public function getStartsAt(): \DateTimeImmutable
    {
        return $this->startsAt;
    }

    public function getExpiresAt(): \DateTimeImmutable
    {
        return $this->expiresAt;
    }

    public function getEndsAt(): ?\DateTimeImmutable
    {
        return $this->endsAt;
    }

    public function end(): void
    {
        $this->endsAt ??= new \DateTimeImmutable();
    }

    public function isActive(): bool
    {
        return null === $this->endsAt && $this->expiresAt > new \DateTimeImmutable();
    }

    /** Durée en minutes (fin, expiration ou maintenant). */
    #[Groups(['impersonation:read'])]
    public function getDurationMinutes(): int
    {
        $fin = $this->endsAt ?? min($this->expiresAt, new \DateTimeImmutable());

        return (int) ceil(($fin->getTimestamp() - $this->startsAt->getTimestamp()) / 60);
    }

    public function getIp(): ?string
    {
        return $this->ip;
    }

    public function setIp(?string $ip): static
    {
        $this->ip = $ip;

        return $this;
    }

    public function getUserAgent(): ?string
    {
        return $this->userAgent;
    }

    public function setUserAgent(?string $userAgent): static
    {
        $this->userAgent = null !== $userAgent ? mb_substr($userAgent, 0, 255) : null;

        return $this;
    }
}
