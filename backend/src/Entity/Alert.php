<?php

namespace App\Entity;

use ApiPlatform\Doctrine\Orm\Filter\DateFilter;
use ApiPlatform\Doctrine\Orm\Filter\ExactFilter;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Post;
use ApiPlatform\Metadata\QueryParameter;
use App\Enum\AlertSeverity;
use App\Enum\AlertType;
use App\Repository\AlertRepository;
use App\State\Processor\AlertReadProcessor;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;

/**
 * Événement à notifier au gérant / propriétaire (stock bas, écart, plafond…).
 * Créée par App\Service\AlerteService ; envoyée par WhatsApp en asynchrone.
 */
#[ORM\Table(name: 'dp_alert')]
#[ORM\Index(name: 'IDX_ALERT_SITE', columns: ['site_id', 'occurred_at'])]
#[ORM\Entity(repositoryClass: AlertRepository::class)]
#[ApiResource(
    operations: [
        new GetCollection(),
        new Get(),
        new Post(uriTemplate: '/alerts/{id}/read', input: false, deserialize: false, processor: AlertReadProcessor::class,
            status: 200, name: 'alert_read', normalizationContext: ['groups' => ['alert:read', 'id'], 'item_uri_template' => '/alerts/{id}']),
    ],
    normalizationContext: ['groups' => ['alert:read', 'id']],
    order: ['occurredAt' => 'DESC'],
    security: "is_granted('ROLE_MANAGER')",
    parameters: [
        'type' => new QueryParameter(filter: new ExactFilter(), property: 'type'),
        'severity' => new QueryParameter(filter: new ExactFilter(), property: 'severity'),
        'occurredAt' => new QueryParameter(filter: new DateFilter(), property: 'occurredAt'),
    ],
)]
class Alert extends BaseEntity implements SiteScopedInterface
{
    use SiteScopedTrait;

    #[ORM\Column(type: Types::STRING, length: 40, enumType: AlertType::class)]
    #[Groups(['alert:read'])]
    private AlertType $type;

    #[ORM\Column(type: Types::STRING, length: 20, enumType: AlertSeverity::class)]
    #[Groups(['alert:read'])]
    private AlertSeverity $severity;

    #[ORM\Column(type: Types::TEXT)]
    #[Groups(['alert:read'])]
    private string $message;

    #[ORM\Column(type: Types::STRING, length: 30, nullable: true)]
    #[Groups(['alert:read'])]
    private ?string $sourceType = null;

    #[ORM\Column(type: Types::STRING, length: 36, nullable: true)]
    #[Groups(['alert:read'])]
    private ?string $sourceId = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    #[Groups(['alert:read'])]
    private \DateTimeImmutable $occurredAt;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE, nullable: true)]
    #[Groups(['alert:read'])]
    private ?\DateTimeImmutable $whatsappSentAt = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE, nullable: true)]
    #[Groups(['alert:read'])]
    private ?\DateTimeImmutable $readAt = null;

    public function __construct(Site $site, AlertType $type, AlertSeverity $severity, string $message)
    {
        parent::__construct();
        $this->site = $site;
        $this->type = $type;
        $this->severity = $severity;
        $this->message = $message;
        $this->occurredAt = new \DateTimeImmutable();
    }

    public function getType(): AlertType
    {
        return $this->type;
    }

    #[Groups(['alert:read'])]
    public function getTypeLabel(): string
    {
        return $this->type->label();
    }

    public function getSeverity(): AlertSeverity
    {
        return $this->severity;
    }

    public function getMessage(): string
    {
        return $this->message;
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

    public function getOccurredAt(): \DateTimeImmutable
    {
        return $this->occurredAt;
    }

    public function getWhatsappSentAt(): ?\DateTimeImmutable
    {
        return $this->whatsappSentAt;
    }

    public function markSent(): void
    {
        $this->whatsappSentAt = new \DateTimeImmutable();
    }

    public function getReadAt(): ?\DateTimeImmutable
    {
        return $this->readAt;
    }

    public function markRead(): void
    {
        $this->readAt ??= new \DateTimeImmutable();
    }
}
