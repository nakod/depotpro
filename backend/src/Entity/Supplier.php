<?php

namespace App\Entity;

use ApiPlatform\Doctrine\Orm\Filter\DateFilter;
use ApiPlatform\Doctrine\Orm\Filter\FreeTextQueryFilter;
use ApiPlatform\Doctrine\Orm\Filter\OrFilter;
use ApiPlatform\Doctrine\Orm\Filter\PartialSearchFilter;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Delete;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\Post;
use ApiPlatform\Metadata\QueryParameter;
use App\Repository\SupplierRepository;
use App\State\Provider\SupplierProvider;
use App\State\Processor\SoftDeleteProcessor;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Fournisseur du dépôt (SOBEBRA…).
 */
#[ORM\Table(name: 'dp_supplier')]
#[ORM\Entity(repositoryClass: SupplierRepository::class)]
#[ApiResource(
    operations: [
        new GetCollection(provider: SupplierProvider::class, security: "is_granted('ROLE_STOREKEEPER')"),
        new Get(provider: SupplierProvider::class, security: "is_granted('ROLE_STOREKEEPER')"),
        new Post(security: "is_granted('ROLE_MANAGER')"),
        new Patch(security: "is_granted('ROLE_MANAGER')"),
        new Delete(security: "is_granted('ROLE_MANAGER')", processor: SoftDeleteProcessor::class),
    ],
    normalizationContext: ['groups' => ['supplier:read', 'reference:read', 'id', 'timestamps']],
    denormalizationContext: ['groups' => ['supplier:write', 'reference:write']],
    order: ['name' => 'ASC'],
    parameters: [
        'q' => new QueryParameter(filter: new FreeTextQueryFilter(new OrFilter(new PartialSearchFilter())), properties: ['name', 'phone']),
        'updated' => new QueryParameter(filter: new DateFilter(), property: 'updated'),
    ],
)]
class Supplier extends BaseEntity implements CompanyScopedInterface, SoftDeletableInterface
{
    use CompanyScopedTrait;
    use SoftDeletableTrait;

    #[ORM\Column(type: Types::STRING, length: 150)]
    #[Groups(['supplier:read', 'supplier:write', 'receipt:read'])]
    #[Assert\NotBlank]
    private ?string $name = null;

    #[ORM\Column(type: Types::STRING, length: 25, nullable: true)]
    #[Groups(['supplier:read', 'supplier:write'])]
    private ?string $phone = null;

    /** « lundi, jeudi » */
    #[ORM\Column(type: Types::STRING, length: 100, nullable: true)]
    #[Groups(['supplier:read', 'supplier:write'])]
    private ?string $deliveryDays = null;

    /** Solde dû au fournisseur pour le site actif (ou tous les sites en vue consolidée). */
    #[Groups(['price:purchase'])]
    public ?int $balance = null;

    public function getName(): ?string
    {
        return $this->name;
    }

    public function setName(?string $name): static
    {
        $this->name = $name;

        return $this;
    }

    public function getPhone(): ?string
    {
        return $this->phone;
    }

    public function setPhone(?string $phone): static
    {
        $this->phone = $phone;

        return $this;
    }

    public function getDeliveryDays(): ?string
    {
        return $this->deliveryDays;
    }

    public function setDeliveryDays(?string $deliveryDays): static
    {
        $this->deliveryDays = $deliveryDays;

        return $this;
    }
}
