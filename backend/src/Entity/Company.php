<?php

namespace App\Entity;

use ApiPlatform\Doctrine\Orm\Filter\FreeTextQueryFilter;
use ApiPlatform\Doctrine\Orm\Filter\OrFilter;
use ApiPlatform\Doctrine\Orm\Filter\PartialSearchFilter;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\Post;
use ApiPlatform\Metadata\QueryParameter;
use App\Enum\CompanyStatus;
use App\Repository\CompanyRepository;
use App\State\Processor\AdminCompanyProcessor;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * La société cliente, abonnée (plusieurs dépôts). Créée par le Super-admin
 * avec son premier dépôt et le compte du propriétaire. Les membres ne voient
 * que leurs compagnies (App\Doctrine\Extension\RestrictionExtension) ; le
 * Super-admin les administre toutes par /api/admin/companies.
 */
#[ORM\Table(name: 'dp_company')]
#[ORM\Entity(repositoryClass: CompanyRepository::class)]
#[ApiResource(
    operations: [
        new GetCollection(security: "is_granted('ROLE_USER')"),
        new Get(security: "is_granted('COMPANY_VIEW', object)"),
        // Propriétaire : coordonnées de sa compagnie (le statut reste au Super-admin).
        new Patch(security: "is_granted('COMPANY_EDIT', object)",
            denormalizationContext: ['groups' => ['company:owner:write']], processor: AdminCompanyProcessor::class, name: 'company_edit'),
        new GetCollection(uriTemplate: '/admin/companies', security: "is_granted('ROLE_SUPER_ADMIN')",
            normalizationContext: ['groups' => ['company:read', 'company:admin', 'id', 'timestamps']], name: 'admin_companies'),
        new Get(uriTemplate: '/admin/companies/{id}', security: "is_granted('ROLE_SUPER_ADMIN')",
            normalizationContext: ['groups' => ['company:read', 'company:admin', 'id', 'timestamps']], name: 'admin_company'),
        new Post(uriTemplate: '/admin/companies', security: "is_granted('ROLE_SUPER_ADMIN')",
            denormalizationContext: ['groups' => ['company:write', 'company:admin:write']],
            normalizationContext: ['groups' => ['company:read', 'company:admin', 'id', 'timestamps']],
            processor: AdminCompanyProcessor::class, name: 'admin_company_create'),
        new Patch(uriTemplate: '/admin/companies/{id}', security: "is_granted('ROLE_SUPER_ADMIN')",
            denormalizationContext: ['groups' => ['company:write', 'company:admin:write']],
            normalizationContext: ['groups' => ['company:read', 'company:admin', 'id', 'timestamps']],
            processor: AdminCompanyProcessor::class, name: 'admin_company_edit'),
    ],
    normalizationContext: ['groups' => ['company:read', 'id', 'timestamps']],
    denormalizationContext: ['groups' => ['company:write']],
    order: ['name' => 'ASC'],
    parameters: [
        'q' => new QueryParameter(filter: new FreeTextQueryFilter(new OrFilter(new PartialSearchFilter())), properties: ['name', 'legalId', 'tradeRegister', 'email']),
    ],
)]
class Company extends BaseEntity
{
    #[ORM\Column(type: Types::STRING, length: 150)]
    #[Groups(['company:read', 'company:write', 'site:read', 'me:read', 'company:owner:write'])]
    #[Assert\NotBlank]
    #[Assert\Length(max: 150)]
    private ?string $name = null;

    /** Identifiant fiscal unique (IFU). */
    #[ORM\Column(type: Types::STRING, length: 30, nullable: true)]
    #[Groups(['company:read', 'company:write', 'company:owner:write'])]
    #[Assert\Length(max: 30)]
    private ?string $legalId = null;

    /** Registre du commerce (RCCM). */
    #[ORM\Column(type: Types::STRING, length: 50, nullable: true)]
    #[Groups(['company:read', 'company:write', 'company:owner:write'])]
    #[Assert\Length(max: 50)]
    private ?string $tradeRegister = null;

    /** Pays de la compagnie : devise et indicatif par défaut. */
    #[ORM\ManyToOne(targetEntity: Country::class)]
    #[ORM\JoinColumn(nullable: true, onDelete: 'SET NULL')]
    #[Groups(['company:read', 'company:write'])]
    private ?Country $country = null;

    /** Devise ISO 4217 (XOF…). */
    #[ORM\Column(type: Types::STRING, length: 3, nullable: true)]
    #[Groups(['company:read', 'company:write', 'company:owner:write'])]
    private ?string $currency = null;

    #[ORM\Column(type: Types::STRING, length: 255, nullable: true)]
    #[Groups(['company:read', 'company:write', 'company:owner:write'])]
    private ?string $logo = null;

    #[ORM\Column(type: Types::STRING, length: 25, nullable: true)]
    #[Groups(['company:read', 'company:write', 'company:owner:write'])]
    private ?string $phone = null;

    #[ORM\Column(type: Types::STRING, length: 180, nullable: true)]
    #[Groups(['company:read', 'company:write', 'company:owner:write'])]
    #[Assert\Email]
    private ?string $email = null;

    #[ORM\Column(type: Types::STRING, length: 255, nullable: true)]
    #[Groups(['company:read', 'company:write', 'company:owner:write'])]
    private ?string $address = null;

    #[ORM\Column(type: Types::STRING, length: 20, enumType: CompanyStatus::class)]
    #[Groups(['company:read', 'company:write'])]
    private CompanyStatus $status = CompanyStatus::ACTIVE;

    /** Premier site à créer avec la compagnie (POST /api/admin/companies), non persisté. */
    #[Groups(['company:admin:write'])]
    public ?array $site = null;

    /** Propriétaire à créer avec la compagnie (POST /api/admin/companies), non persisté. */
    #[Groups(['company:admin:write'])]
    public ?array $owner = null;

    public function getName(): ?string
    {
        return $this->name;
    }

    public function setName(?string $name): static
    {
        $this->name = $name;

        return $this;
    }

    public function getLegalId(): ?string
    {
        return $this->legalId;
    }

    public function setLegalId(?string $legalId): static
    {
        $this->legalId = $legalId;

        return $this;
    }

    public function getTradeRegister(): ?string
    {
        return $this->tradeRegister;
    }

    public function setTradeRegister(?string $tradeRegister): static
    {
        $this->tradeRegister = $tradeRegister;

        return $this;
    }

    public function getCountry(): ?Country
    {
        return $this->country;
    }

    public function setCountry(?Country $country): static
    {
        $this->country = $country;

        return $this;
    }

    public function getCurrency(): ?string
    {
        return $this->currency;
    }

    public function setCurrency(?string $currency): static
    {
        $this->currency = null !== $currency ? strtoupper(trim($currency)) : null;

        return $this;
    }

    public function getLogo(): ?string
    {
        return $this->logo;
    }

    public function setLogo(?string $logo): static
    {
        $this->logo = $logo;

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

    public function getEmail(): ?string
    {
        return $this->email;
    }

    public function setEmail(?string $email): static
    {
        $this->email = null !== $email && '' !== trim($email) ? mb_strtolower(trim($email)) : null;

        return $this;
    }

    public function getAddress(): ?string
    {
        return $this->address;
    }

    public function setAddress(?string $address): static
    {
        $this->address = $address;

        return $this;
    }

    public function getStatus(): CompanyStatus
    {
        return $this->status;
    }

    public function setStatus(CompanyStatus $status): static
    {
        $this->status = $status;

        return $this;
    }

    public function isActive(): bool
    {
        return CompanyStatus::ACTIVE === $this->status;
    }

    #[Groups(['company:read', 'me:read'])]
    public function getCountryIso(): ?string
    {
        return $this->country?->getIso();
    }
}
