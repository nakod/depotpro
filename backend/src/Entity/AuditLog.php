<?php

namespace App\Entity;

use ApiPlatform\Doctrine\Orm\Filter\DateFilter;
use ApiPlatform\Doctrine\Orm\Filter\ExactFilter;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\QueryParameter;
use App\Repository\AuditLogRepository;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Uid\Uuid;

/**
 * Journal d'audit (modèle AuditLog d'auto-moto) : qui a fait quoi, avec
 * l'ancienne et la nouvelle valeur, et l'intervenant réel en impersonation.
 * Lecture : propriétaire = son dépôt (filtre dépôt) ; Super-admin = tout.
 */
#[ORM\Table(name: 'dp_audit_log')]
#[ORM\Index(name: 'IDX_AUDIT_RESOURCE', columns: ['resource', 'resource_id'])]
#[ORM\Entity(repositoryClass: AuditLogRepository::class)]
#[ApiResource(
    operations: [
        new GetCollection(uriTemplate: '/audit_logs', security: "is_granted('ROLE_OWNER') or is_granted('ROLE_SUPER_ADMIN')"),
        new Get(uriTemplate: '/audit_logs/{id}', security: "is_granted('ROLE_OWNER') or is_granted('ROLE_SUPER_ADMIN')"),
    ],
    normalizationContext: ['groups' => ['audit:read', 'id']],
    order: ['occurredAt' => 'DESC'],
    parameters: [
        'action' => new QueryParameter(filter: new ExactFilter(), property: 'action'),
        'resource' => new QueryParameter(filter: new ExactFilter(), property: 'resource'),
        'resourceId' => new QueryParameter(filter: new ExactFilter(), property: 'resourceId'),
        'occurredAt' => new QueryParameter(filter: new DateFilter(), property: 'occurredAt'),
    ],
)]
class AuditLog extends BaseEntity implements SiteSharedInterface
{
    use SiteSharedTrait;

    #[ORM\Column(type: UuidType::NAME, nullable: true)]
    private ?Uuid $userId = null;

    #[ORM\Column(type: Types::STRING, length: 200, nullable: true)]
    #[Groups(['audit:read'])]
    private ?string $userName = null;

    #[ORM\Column(type: UuidType::NAME, nullable: true)]
    private ?Uuid $impersonatorId = null;

    #[ORM\Column(type: Types::STRING, length: 200, nullable: true)]
    #[Groups(['audit:read'])]
    private ?string $impersonatorName = null;

    #[ORM\Column(type: Types::STRING, length: 50)]
    #[Groups(['audit:read'])]
    private string $action;

    #[ORM\Column(type: Types::STRING, length: 60, nullable: true)]
    #[Groups(['audit:read'])]
    private ?string $resource = null;

    #[ORM\Column(type: Types::STRING, length: 36, nullable: true)]
    #[Groups(['audit:read'])]
    private ?string $resourceId = null;

    #[ORM\Column(type: Types::JSON, nullable: true)]
    #[Groups(['audit:read'])]
    private ?array $oldValues = null;

    #[ORM\Column(type: Types::JSON, nullable: true)]
    #[Groups(['audit:read'])]
    private ?array $newValues = null;

    #[ORM\Column(type: Types::STRING, length: 45, nullable: true)]
    #[Groups(['audit:read'])]
    private ?string $ip = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    #[Groups(['audit:read'])]
    private \DateTimeImmutable $occurredAt;

    public function __construct(string $action)
    {
        parent::__construct();
        $this->action = $action;
        $this->occurredAt = new \DateTimeImmutable();
    }

    public function setUser(?User $u): static
    {
        $this->userId = $u?->getId();
        $this->userName = $u ? ($u->getFullName() ?: $u->getUserIdentifier()) : null;

        return $this;
    }

    public function setImpersonator(?Uuid $id, ?string $name): static
    {
        $this->impersonatorId = $id;
        $this->impersonatorName = $name;

        return $this;
    }

    public function getUserId(): ?Uuid
    {
        return $this->userId;
    }

    public function getUserName(): ?string
    {
        return $this->userName;
    }

    public function getImpersonatorId(): ?Uuid
    {
        return $this->impersonatorId;
    }

    public function getImpersonatorName(): ?string
    {
        return $this->impersonatorName;
    }

    public function getAction(): string
    {
        return $this->action;
    }

    public function getResource(): ?string
    {
        return $this->resource;
    }

    public function getResourceId(): ?string
    {
        return $this->resourceId;
    }

    public function setResource(?string $resource, ?string $id): static
    {
        $this->resource = $resource;
        $this->resourceId = $id;

        return $this;
    }

    public function getOldValues(): ?array
    {
        return $this->oldValues;
    }

    public function getNewValues(): ?array
    {
        return $this->newValues;
    }

    public function setChangements(?array $oldValues, ?array $newValues): static
    {
        $this->oldValues = $oldValues;
        $this->newValues = $newValues;

        return $this;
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

    public function getOccurredAt(): \DateTimeImmutable
    {
        return $this->occurredAt;
    }

    #[Groups(['audit:read'])]
    public function getSiteName(): ?string
    {
        return $this->site?->getName();
    }
}
