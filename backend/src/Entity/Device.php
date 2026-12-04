<?php

namespace App\Entity;

use ApiPlatform\Metadata\ApiProperty;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\Post;
use App\Repository\DeviceRepository;
use App\State\Processor\DeviceProcessor;
use App\State\Provider\DeviceSyncProvider;
use App\State\Provider\DeviceUsersProvider;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Validator\Constraints\UniqueEntity;
use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Uid\Uuid;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Tablette ou téléphone enregistré. L'identifiant est généré par la PWA à
 * l'installation. Un appareil désactivé ne peut plus se connecter ni synchroniser.
 */
#[ORM\Table(name: 'dp_device')]
#[ORM\UniqueConstraint(name: 'UNIQ_DEVICE_PREFIX', columns: ['site_id', 'ticket_prefix'])]
#[ORM\Entity(repositoryClass: DeviceRepository::class)]
#[UniqueEntity(fields: ['site', 'ticketPrefix'], message: 'Ce préfixe de ticket est déjà utilisé dans le dépôt.')]
#[ApiResource(
    operations: [
        new GetCollection(security: "is_granted('ROLE_MANAGER')"),
        new Get(security: "is_granted('ROLE_USER')"),
        new Post(security: "is_granted('ROLE_MANAGER')", processor: DeviceProcessor::class),
        new Patch(security: "is_granted('ROLE_MANAGER')", processor: DeviceProcessor::class),
        // Empreintes des PIN des utilisateurs autorisés (vérification hors ligne).
        new Get(uriTemplate: '/devices/{id}/users', provider: DeviceUsersProvider::class,
            security: "is_granted('ROLE_USER')", output: false, name: 'device_users'),
        // État de synchronisation (gérant, Support).
        new Get(uriTemplate: '/devices/{id}/sync', provider: DeviceSyncProvider::class,
            security: "is_granted('ROLE_MANAGER')", output: false, name: 'device_sync'),
        // Super-admin : tous les appareils.
        new GetCollection(uriTemplate: '/admin/devices', security: "is_granted('ROLE_SUPER_ADMIN')",
            normalizationContext: ['groups' => ['device:read', 'device:admin', 'id']], name: 'admin_devices'),
        new Patch(uriTemplate: '/admin/devices/{id}', security: "is_granted('ROLE_SUPER_ADMIN')",
            denormalizationContext: ['groups' => ['device:admin:write']], name: 'admin_device_edit'),
    ],
    normalizationContext: ['groups' => ['device:read', 'id']],
    denormalizationContext: ['groups' => ['device:write']],
    order: ['label' => 'ASC'],
)]
class Device extends BaseEntity implements SiteScopedInterface
{
    use SiteScopedTrait;

    /** Identifiant choisi par la PWA (POST). */
    #[Groups(['device:write'])]
    #[ApiProperty(identifier: false)]
    public ?Uuid $identifier = null;

    #[ORM\Column(type: Types::STRING, length: 100)]
    #[Groups(['device:read', 'device:write', 'me:read', 'operation:read'])]
    #[Assert\NotBlank]
    private ?string $label = null;

    #[ORM\Column(type: Types::STRING, length: 4)]
    #[Groups(['device:read', 'device:write', 'me:read'])]
    #[Assert\NotBlank]
    #[Assert\Regex(pattern: '/^[A-Z0-9]{1,4}$/', message: 'Préfixe de 1 à 4 caractères (lettres majuscules, chiffres).')]
    private ?string $ticketPrefix = null;

    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['device:read', 'me:read'])]
    private int $lastTicketCounter = 0;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE, nullable: true)]
    #[Groups(['device:read'])]
    private ?\DateTimeImmutable $lastSyncAt = null;

    #[ORM\Column(type: Types::BOOLEAN)]
    #[Groups(['device:read', 'device:write', 'device:admin:write', 'me:read'])]
    private bool $active = true;

    #[Groups(['device:admin'])]
    public function getSiteName(): ?string
    {
        return $this->site?->getName();
    }

    public function getLabel(): ?string
    {
        return $this->label;
    }

    public function setLabel(?string $label): static
    {
        $this->label = $label;

        return $this;
    }

    public function getTicketPrefix(): ?string
    {
        return $this->ticketPrefix;
    }

    public function setTicketPrefix(?string $ticketPrefix): static
    {
        $this->ticketPrefix = null !== $ticketPrefix ? strtoupper(trim($ticketPrefix)) : null;

        return $this;
    }

    public function getLastTicketCounter(): int
    {
        return $this->lastTicketCounter;
    }

    public function setLastTicketCounter(int $compteur): static
    {
        $this->lastTicketCounter = $compteur;

        return $this;
    }

    public function getLastSyncAt(): ?\DateTimeImmutable
    {
        return $this->lastSyncAt;
    }

    public function setLastSyncAt(?\DateTimeImmutable $le): static
    {
        $this->lastSyncAt = $le;

        return $this;
    }

    public function isActive(): bool
    {
        return $this->active;
    }

    public function setActive(bool $active): static
    {
        $this->active = $active;

        return $this;
    }
}
