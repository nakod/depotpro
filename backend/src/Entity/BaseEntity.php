<?php

namespace App\Entity;

use ApiPlatform\Metadata\ApiProperty;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Uid\Uuid;

/**
 * Socle de toutes les entités (modèle auto-moto) : identifiant UUID v7 en
 * BINARY(16), dates de création et de mise à jour.
 *
 * Adaptation hors ligne : l'identifiant peut être fourni par l'appareil (une
 * vente créée sans réseau garde son identifiant définitif). Sinon un v7 est tiré.
 */
#[ORM\MappedSuperclass]
abstract class BaseEntity
{
    #[ORM\Id]
    #[ORM\Column(type: UuidType::NAME, unique: true)]
    #[ApiProperty(identifier: true)]
    #[Groups(['id'])]
    protected Uuid $id;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    #[Groups(['timestamps'])]
    protected \DateTimeImmutable $created;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    #[Groups(['timestamps'])]
    protected \DateTimeImmutable $updated;

    public function __construct(?Uuid $id = null)
    {
        $this->id = $id ?? Uuid::v7();
        $this->created = new \DateTimeImmutable();
        $this->updated = $this->created;
    }

    public function getId(): Uuid
    {
        return $this->id;
    }

    /** Identifiant choisi par l'appareil (création hors ligne), avant la première écriture. */
    public function setId(Uuid $id): static
    {
        $this->id = $id;

        return $this;
    }

    public function getCreated(): \DateTimeImmutable
    {
        return $this->created;
    }

    public function getUpdated(): \DateTimeImmutable
    {
        return $this->updated;
    }

    public function touch(): void
    {
        $this->updated = new \DateTimeImmutable();
    }

    public function getClassName(): string
    {
        $parts = explode('\\', static::class);

        return strtolower(end($parts));
    }
}
