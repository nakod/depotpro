<?php

namespace App\Entity;

use ApiPlatform\Doctrine\Orm\Filter\BooleanFilter;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\Post;
use ApiPlatform\Metadata\QueryParameter;
use App\Dto\CategoryInput;
use App\Dto\CategoryPatchInput;
use App\Repository\CategoryRepository;
use App\State\Processor\CategoryProcessor;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Catégorie de produit commune à toute la plateforme (point 10) : le slug
 * unique sert à repérer les doublons ; une catégorie retirée reste liée à ses
 * produits mais disparaît des choix (active = false).
 */
#[ORM\Table(name: 'dp_category')]
#[ORM\UniqueConstraint(name: 'UNIQ_CATEGORY_SLUG', columns: ['slug'])]
#[ORM\Entity(repositoryClass: CategoryRepository::class)]
#[ApiResource(
    operations: [
        new GetCollection(security: "is_granted('ROLE_USER')"),
        new Get(security: "is_granted('ROLE_USER')"),
        new Post(input: CategoryInput::class, processor: CategoryProcessor::class,
            security: "is_granted('ROLE_MANAGER') or is_granted('ROLE_SUPER_ADMIN')", name: 'category_create'),
        new Patch(input: CategoryPatchInput::class, processor: CategoryProcessor::class,
            security: "is_granted('ROLE_SUPER_ADMIN')"),
    ],
    normalizationContext: ['groups' => ['category:read', 'id', 'timestamps']],
    order: ['sortOrder' => 'ASC', 'label' => 'ASC'],
    security: "is_granted('ROLE_USER')",
    parameters: [
        'active' => new QueryParameter(filter: new BooleanFilter(), property: 'active'),
    ],
)]
class Category extends BaseEntity
{
    #[ORM\Column(type: Types::STRING, length: 80)]
    #[Groups(['category:read', 'category:write', 'product:read'])]
    #[Assert\NotBlank(message: 'Le libellé est obligatoire.')]
    #[Assert\Length(max: 80)]
    private ?string $label = null;

    #[ORM\Column(type: Types::STRING, length: 80)]
    #[Groups(['category:read'])]
    private string $slug = '';

    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['category:read', 'category:write'])]
    private int $sortOrder = 0;

    #[ORM\Column(type: Types::BOOLEAN)]
    #[Groups(['category:read', 'category:write'])]
    private bool $active = true;

    #[ORM\ManyToOne(targetEntity: Site::class)]
    #[ORM\JoinColumn(nullable: true, onDelete: 'SET NULL')]
    #[Groups(['category:read'])]
    private ?Site $createdBySite = null;

    /** Journal des créations et modifications (jamais envoyé par l'appareil). */
    #[ORM\Column(type: Types::JSON)]
    #[Groups(['category:read'])]
    private array $traces = [];

    public function getLabel(): ?string
    {
        return $this->label;
    }

    public function setLabel(?string $label): static
    {
        $this->label = $label;

        return $this;
    }

    public function getSlug(): string
    {
        return $this->slug;
    }

    public function setSlug(string $slug): static
    {
        $this->slug = $slug;

        return $this;
    }

    public function getSortOrder(): int
    {
        return $this->sortOrder;
    }

    public function setSortOrder(int $sortOrder): static
    {
        $this->sortOrder = $sortOrder;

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

    public function getCreatedBySite(): ?Site
    {
        return $this->createdBySite;
    }

    public function setCreatedBySite(?Site $createdBySite): static
    {
        $this->createdBySite = $createdBySite;

        return $this;
    }

    public function getTraces(): array
    {
        return $this->traces;
    }

    public function setTraces(array $traces): static
    {
        $this->traces = $traces;

        return $this;
    }
}
