<?php

namespace App\Entity;

use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Delete;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Post;
use App\Repository\StockZoneRepository;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Zone de rangement d'un site (magasin, cour, chambre froide), facultative :
 * un site sans zone n'en voit rien. Un inventaire peut être fait par zone ; à
 * la validation, les inventaires des autres zones en attente sont additionnés.
 */
#[ORM\Table(name: 'dp_stock_zone')]
#[ORM\Entity(repositoryClass: StockZoneRepository::class)]
#[ApiResource(
    operations: [
        new GetCollection(),
        new Get(),
        new Post(security: "is_granted('ROLE_MANAGER')"),
        new Delete(security: "is_granted('ROLE_MANAGER')"),
    ],
    normalizationContext: ['groups' => ['zone:read', 'id']],
    denormalizationContext: ['groups' => ['zone:write']],
    order: ['sortOrder' => 'ASC', 'label' => 'ASC'],
    security: "is_granted('ROLE_STOREKEEPER')",
)]
class StockZone extends BaseEntity implements SiteScopedInterface
{
    use SiteScopedTrait;

    #[ORM\Column(type: Types::STRING, length: 60)]
    #[Assert\NotBlank(message: 'Donnez un nom à la zone.')]
    #[Assert\Length(max: 60)]
    #[Groups(['zone:read', 'zone:write', 'stock_count:read'])]
    private string $label = '';

    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['zone:read', 'zone:write'])]
    private int $sortOrder = 0;

    public function getLabel(): string
    {
        return $this->label;
    }

    public function setLabel(string $label): static
    {
        $this->label = trim($label);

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
}
