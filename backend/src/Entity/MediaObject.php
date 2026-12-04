<?php

namespace App\Entity;

use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\Post;
use App\Repository\MediaObjectRepository;
use App\State\Processor\MediaObjectProcessor;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\HttpFoundation\File\File;
use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Fichier téléversé (photo / scan du bon de livraison). Jamais public : lu
 * par une adresse signée et limitée dans le temps (App\Controller\MediaContentController).
 */
#[ORM\Table(name: 'dp_media_object')]
#[ORM\Entity(repositoryClass: MediaObjectRepository::class)]
#[ApiResource(
    shortName: 'Media',
    operations: [
        new Get(uriTemplate: '/medias/{id}'),
        new Post(uriTemplate: '/medias', inputFormats: ['multipart' => ['multipart/form-data']],
            processor: MediaObjectProcessor::class, deserialize: false, name: 'media_upload'),
    ],
    normalizationContext: ['groups' => ['media:read', 'id']],
    security: "is_granted('ROLE_STOREKEEPER')",
)]
class MediaObject extends BaseEntity implements SiteScopedInterface
{
    use SiteScopedTrait;

    #[Assert\NotNull]
    #[Assert\File(maxSize: '8M', mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])]
    public ?File $file = null;

    #[ORM\Column(type: Types::STRING, length: 255)]
    private ?string $path = null;

    #[ORM\Column(type: Types::STRING, length: 100)]
    #[Groups(['media:read'])]
    private ?string $mimeType = null;

    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['media:read'])]
    private int $size = 0;

    #[ORM\Column(type: Types::STRING, length: 255, nullable: true)]
    #[Groups(['media:read'])]
    private ?string $originalName = null;

    /** Adresse signée, renseignée à la lecture (non persistée). */
    #[Groups(['media:read', 'receipt:read'])]
    public ?string $contentUrl = null;

    public function getPath(): ?string
    {
        return $this->path;
    }

    public function setPath(?string $path): static
    {
        $this->path = $path;

        return $this;
    }

    public function getMimeType(): ?string
    {
        return $this->mimeType;
    }

    public function setMimeType(?string $mimeType): static
    {
        $this->mimeType = $mimeType;

        return $this;
    }

    public function getSize(): int
    {
        return $this->size;
    }

    public function setSize(int $size): static
    {
        $this->size = $size;

        return $this;
    }

    public function getOriginalName(): ?string
    {
        return $this->originalName;
    }

    public function setOriginalName(?string $originalName): static
    {
        $this->originalName = $originalName;

        return $this;
    }
}
