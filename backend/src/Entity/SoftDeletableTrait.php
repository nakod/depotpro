<?php

namespace App\Entity;

use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;

/**
 * Référentiel téléchargé par les appareils : verrou optimiste (version) et
 * suppression logique (supprimeLe) pour que la synchro apprenne les suppressions.
 * Le client renvoie la version qu'il connaît : si elle est dépassée, 409
 * (contrôle fait par App\Subscriber\EntitySubscriber).
 */
trait SoftDeletableTrait
{
    #[ORM\Version]
    #[ORM\Column(type: Types::INTEGER)]
    protected int $version = 1;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE, nullable: true)]
    #[Groups(['reference:read'])]
    protected ?\DateTimeImmutable $deletedAt = null;

    /** Version envoyée par le client (non persistée). */
    private ?int $expectedVersion = null;

    #[Groups(['reference:read'])]
    public function getVersion(): int
    {
        return $this->version;
    }

    #[Groups(['reference:write'])]
    public function setVersion(?int $version): static
    {
        $this->expectedVersion = $version;

        return $this;
    }

    public function getExpectedVersion(): ?int
    {
        return $this->expectedVersion;
    }

    public function getDeletedAt(): ?\DateTimeImmutable
    {
        return $this->deletedAt;
    }

    public function isSupprime(): bool
    {
        return null !== $this->deletedAt;
    }

    public function softDelete(): void
    {
        $this->deletedAt = new \DateTimeImmutable();
        $this->touch();
    }
}
