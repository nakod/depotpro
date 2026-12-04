<?php

namespace App\Entity;

use ApiPlatform\Doctrine\Orm\Filter\BooleanFilter;
use ApiPlatform\Doctrine\Orm\Filter\ExistsFilter;
use ApiPlatform\Doctrine\Orm\Filter\FreeTextQueryFilter;
use ApiPlatform\Doctrine\Orm\Filter\OrFilter;
use ApiPlatform\Doctrine\Orm\Filter\PartialSearchFilter;
use ApiPlatform\Doctrine\Orm\Filter\SortFilter;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\Post;
use ApiPlatform\Metadata\QueryParameter;
use App\Dto\PasswordInput;
use App\Enum\Shift;
use App\Repository\UserRepository;
use App\Service\AccessCodeService;
use App\State\Processor\AdminUserProcessor;
use App\State\Processor\PasswordProcessor;
use App\State\Processor\UserProcessor;
use App\State\Provider\MeProvider;
use App\Validator\InternationalPhone;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Validator\Constraints\UniqueEntity;
use Symfony\Component\Security\Core\User\PasswordAuthenticatedUserInterface;
use Symfony\Component\Security\Core\User\UserInterface;
use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Validator\Constraints as Assert;
use Symfony\Component\Validator\Context\ExecutionContextInterface;

/**
 * Un compte, valable dans plusieurs dépôts (rôle par dépôt dans dp_membership).
 * Le dépôt actif est porté par le jeton et chargé par App\Security\UserProvider
 * (propriétés non persistées depotActif / rolesDepot).
 * Les rôles plateforme (Super-admin, Support) sont dans `roles`.
 */
#[ORM\Table(name: 'dp_user')]
#[ORM\UniqueConstraint(name: 'UNIQ_USER_PHONE', columns: ['phone'])]
#[ORM\UniqueConstraint(name: 'UNIQ_USER_EMAIL', columns: ['email'])]
#[ORM\Entity(repositoryClass: UserRepository::class)]
#[UniqueEntity(fields: ['phone'], message: 'Ce numéro de téléphone est déjà utilisé.')]
#[UniqueEntity(fields: ['email'], message: 'Cet email est déjà utilisé.')]
#[ApiResource(
    operations: [
        new Get(uriTemplate: '/users/{id}', requirements: ['id' => '[0-9a-fA-F-]{36}'], security: "is_granted('USER_VIEW', object)"),
        new Get(uriTemplate: '/me', provider: MeProvider::class, security: "is_granted('ROLE_USER')",
            normalizationContext: ['groups' => ['user:read', 'me:read', 'id'], 'item_uri_template' => '/users/{id}'], name: 'me'),
        // Code personnel (compte dépôt) ou mot de passe (plateforme) ; « ancien » facultatif à la première connexion.
        new Patch(uriTemplate: '/me/password', input: PasswordInput::class, provider: MeProvider::class, processor: PasswordProcessor::class,
            security: "is_granted('ROLE_USER')", name: 'me_password', denormalizationContext: ['groups' => ['me:write']],
            normalizationContext: ['groups' => ['user:read', 'id'], 'item_uri_template' => '/users/{id}']),
        // Gérant / propriétaire : les membres de son dépôt (App\Doctrine\Extension\UtilisateurExtension).
        new GetCollection(security: "is_granted('ROLE_MANAGER') or is_granted('ROLE_SUPER_ADMIN')"),
        new Post(security: "is_granted('ROLE_MANAGER') or is_granted('ROLE_SUPER_ADMIN')", processor: UserProcessor::class),
        new Patch(security: "is_granted('USER_EDIT', object)", processor: UserProcessor::class),
        // Super-admin : comptes plateforme (Support, Super-admin).
        new GetCollection(uriTemplate: '/admin/users', security: "is_granted('ROLE_SUPER_ADMIN')", name: 'admin_users',
            normalizationContext: ['groups' => ['user:read', 'admin:read', 'id', 'timestamps']],
            parameters: [
                'platform' => new QueryParameter(filter: new BooleanFilter(), property: 'platform'),
                // Demandes de nouveau code en attente : ?codeRequested=true.
                'codeRequested' => new QueryParameter(filter: new ExistsFilter(), property: 'codeRequestedAt'),
                'q' => new QueryParameter(filter: new FreeTextQueryFilter(new OrFilter(new PartialSearchFilter())), properties: ['name', 'firstName', 'phone', 'email']),
            ]),
        new Post(uriTemplate: '/admin/users', security: "is_granted('ROLE_SUPER_ADMIN')", processor: AdminUserProcessor::class, name: 'admin_user_create',
            denormalizationContext: ['groups' => ['user:write', 'admin:write']],
            normalizationContext: ['groups' => ['user:read', 'admin:read', 'id', 'timestamps']]),
        new Patch(uriTemplate: '/admin/users/{id}', security: "is_granted('ROLE_SUPER_ADMIN')", processor: AdminUserProcessor::class, name: 'admin_user_edit',
            denormalizationContext: ['groups' => ['user:write', 'admin:write']],
            normalizationContext: ['groups' => ['user:read', 'admin:read', 'id', 'timestamps']]),
    ],
    normalizationContext: ['groups' => ['user:read', 'id', 'timestamps']],
    denormalizationContext: ['groups' => ['user:write']],
    order: ['name' => 'ASC'],
    parameters: [
        'q' => new QueryParameter(filter: new FreeTextQueryFilter(new OrFilter(new PartialSearchFilter())), properties: ['name', 'firstName', 'phone', 'email']),
        'order[name]' => new QueryParameter(filter: new SortFilter(), property: 'name'),
    ],
)]
#[Assert\Expression('this.getEmail() !== null or this.getPhone() !== null', message: 'Renseignez un téléphone ou un email.')]
class User extends BaseEntity implements UserInterface, PasswordAuthenticatedUserInterface
{
    public const ROLES_PLATEFORME = ['ROLE_SUPER_ADMIN', 'ROLE_IMPERSONATOR'];

    #[ORM\Column(type: Types::STRING, length: 100)]
    #[Groups(['user:read', 'user:write', 'member:read', 'operation:read', 'support:read'])]
    #[Assert\NotBlank]
    #[Assert\Length(max: 100)]
    private ?string $name = null;

    #[ORM\Column(type: Types::STRING, length: 100, nullable: true)]
    #[Groups(['user:read', 'user:write', 'member:read', 'operation:read', 'support:read'])]
    #[Assert\Length(max: 100)]
    private ?string $firstName = null;

    /** Format E.164 : +2290197000000 (identifiant de connexion), d'un pays de dp_pays. */
    #[ORM\Column(type: Types::STRING, length: 25, nullable: true)]
    #[Groups(['user:read', 'user:write', 'member:read', 'support:read'])]
    #[InternationalPhone]
    private ?string $phone = null;

    #[ORM\Column(type: Types::STRING, length: 180, nullable: true)]
    #[Groups(['user:read', 'user:write', 'support:read'])]
    #[Assert\Email]
    private ?string $email = null;

    #[ORM\Column(type: Types::STRING, length: 255, nullable: true)]
    private ?string $password = null;

    /**
     * Code provisoire posé par un administrateur (création, réinitialisation) :
     * 4 chiffres pour un compte dépôt, 8 caractères minimum pour un compte
     * plateforme (App\Service\CodeAccesService).
     */
    #[Groups(['user:write'])]
    #[Assert\Length(max: 4096)]
    private ?string $plainPassword = null;

    /** Empreinte bcrypt du code (comptes dépôt) : déverrouillage hors ligne. */
    #[ORM\Column(type: Types::STRING, length: 255, nullable: true)]
    private ?string $pinHash = null;

    /** Rôles plateforme uniquement (ROLE_SUPER_ADMIN, ROLE_IMPERSONATOR). */
    #[ORM\Column(type: Types::JSON)]
    #[Groups(['admin:read', 'admin:write'])]
    private array $roles = [];

    /** Compte de l'équipe DépôtPro : jamais rattaché à un dépôt, jamais impersonnable. */
    #[ORM\Column(type: Types::BOOLEAN)]
    #[Groups(['user:read', 'admin:write'])]
    private bool $platform = false;

    #[ORM\Column(type: Types::STRING, length: 10, nullable: true, enumType: Shift::class)]
    #[Groups(['user:read', 'user:write', 'member:read'])]
    private ?Shift $shift = null;

    #[ORM\Column(type: Types::BOOLEAN)]
    #[Groups(['user:read', 'user:write', 'support:read'])]
    private bool $active = true;

    #[ORM\Column(type: Types::BOOLEAN)]
    #[Groups(['user:read', 'me:read'])]
    private bool $mustChangePassword = false;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE, nullable: true)]
    #[Groups(['user:read', 'support:read'])]
    private ?\DateTimeImmutable $lastLoginAt = null;

    /** Code perdu : date de la demande en attente (effacée quand un code provisoire est posé). */
    #[ORM\Column(type: Types::DATETIME_IMMUTABLE, nullable: true)]
    #[Groups(['user:read', 'member:read', 'support:read'])]
    private ?\DateTimeImmutable $codeRequestedAt = null;

    /** Rôle à donner dans la compagnie / le site actif à la création (POST), non persisté. */
    #[Groups(['user:write'])]
    #[Assert\Choice(choices: ['owner', 'director', 'manager', 'seller', 'storekeeper'])]
    public ?string $role = null;

    /** Dépôt actif, issu du jeton (non persisté). */
    private ?Site $activeSite = null;

    /** Rôles Symfony dans le dépôt actif (non persistés). */
    private array $siteRoles = [];

    /** Compagnie active, issue du jeton (non persistée). */
    private ?Company $activeCompany = null;

    /** Rôles de compagnie (OWNER, DIRECTOR) dans la compagnie active (non persistés). */
    private array $companyRoles = [];

    /** Compagnies du compte pour GET /me (non persistées). */
    private array $companies = [];

    /** Appareil porté par le jeton (non persisté). */
    private ?Device $activeDevice = null;

    /** Pour GET /me (non persistés). */
    private array $sites = [];

    /** Empreinte bcrypt du PIN du compte connecté, pour GET /me hors impersonation (non persistée). */
    #[Groups(['me:read'])]
    public ?string $pinDigest = null;

    /** Session d'impersonation portée par le jeton (non persistée). */
    private ?ImpersonationSession $impersonation = null;

    #[Assert\Callback]
    public function validateTemporaryCode(ExecutionContextInterface $context): void
    {
        if (null !== $this->plainPassword && null !== ($erreur = AccessCodeService::erreurFormat($this->platform, $this->plainPassword))) {
            $context->buildViolation($erreur)->atPath('plainPassword')->addViolation();
        }
    }

    public function getUserIdentifier(): string
    {
        return (string) ($this->phone ?? $this->email);
    }

    #[Groups(['me:read', 'member:read'])]
    public function getRoles(): array
    {
        return array_values(array_unique(array_merge(['ROLE_USER'], $this->roles, $this->companyRoles, $this->siteRoles)));
    }

    public function getRolesPlateforme(): array
    {
        return $this->roles;
    }

    public function setRoles(array $roles): static
    {
        $this->roles = array_values(array_intersect($roles, self::ROLES_PLATEFORME));
        $this->platform = [] !== $this->roles;

        return $this;
    }

    public function isSuperAdmin(): bool
    {
        return \in_array('ROLE_SUPER_ADMIN', $this->roles, true);
    }

    public function isPlatform(): bool
    {
        return $this->platform;
    }

    public function setPlatform(bool $platform): static
    {
        $this->platform = $platform;

        return $this;
    }

    public function eraseCredentials(): void
    {
        $this->plainPassword = null;
    }

    public function getName(): ?string
    {
        return $this->name;
    }

    public function setName(?string $name): static
    {
        $this->name = $name;

        return $this;
    }

    public function getFirstName(): ?string
    {
        return $this->firstName;
    }

    public function setFirstName(?string $firstName): static
    {
        $this->firstName = $firstName;

        return $this;
    }

    #[Groups(['user:read', 'member:read', 'operation:read', 'support:read', 'me:read'])]
    public function getFullName(): string
    {
        return trim(($this->firstName ?? '').' '.($this->name ?? ''));
    }

    public function getPhone(): ?string
    {
        return $this->phone;
    }

    public function setPhone(?string $phone): static
    {
        $this->phone = null !== $phone ? \App\Utils\Base::normaliserTelephone($phone) : null;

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

    public function getPassword(): ?string
    {
        return $this->password;
    }

    public function setPassword(?string $password): static
    {
        $this->password = $password;

        return $this;
    }

    public function getPlainPassword(): ?string
    {
        return $this->plainPassword;
    }

    public function setPlainPassword(?string $plainPassword): static
    {
        $this->plainPassword = $plainPassword;

        return $this;
    }

    public function getPinHash(): ?string
    {
        return $this->pinHash;
    }

    public function setPinHash(?string $pinHash): static
    {
        $this->pinHash = $pinHash;

        return $this;
    }

    #[Groups(['me:read', 'user:read'])]
    public function isPinSet(): bool
    {
        return null !== $this->pinHash;
    }

    public function getShift(): ?Shift
    {
        return $this->shift;
    }

    public function setShift(?Shift $shift): static
    {
        $this->shift = $shift;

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

    public function isMustChangePassword(): bool
    {
        return $this->mustChangePassword;
    }

    public function setMustChangePassword(bool $mustChangePassword): static
    {
        $this->mustChangePassword = $mustChangePassword;

        return $this;
    }

    public function getLastLoginAt(): ?\DateTimeImmutable
    {
        return $this->lastLoginAt;
    }

    public function setLastLoginAt(?\DateTimeImmutable $lastLoginAt): static
    {
        $this->lastLoginAt = $lastLoginAt;

        return $this;
    }

    public function getCodeRequestedAt(): ?\DateTimeImmutable
    {
        return $this->codeRequestedAt;
    }

    public function setCodeRequestedAt(?\DateTimeImmutable $codeRequestedAt): static
    {
        $this->codeRequestedAt = $codeRequestedAt;

        return $this;
    }

    #[Groups(['me:read'])]
    public function getActiveSite(): ?Site
    {
        return $this->activeSite;
    }

    public function setActiveSite(?Site $site, array $siteRoles = []): static
    {
        $this->activeSite = $site;
        $this->siteRoles = $siteRoles;

        return $this;
    }

    public function getSiteRoles(): array
    {
        return $this->siteRoles;
    }

    #[Groups(['me:read'])]
    public function getActiveCompany(): ?Company
    {
        return $this->activeCompany;
    }

    public function setActiveCompany(?Company $company, array $companyRoles = []): static
    {
        $this->activeCompany = $company;
        $this->companyRoles = $companyRoles;

        return $this;
    }

    public function getCompanyRoles(): array
    {
        return $this->companyRoles;
    }

    /** Rôle de compagnie (OWNER / DIRECTOR) dans la compagnie active. */
    public function hasCompanyRole(): bool
    {
        return [] !== $this->companyRoles;
    }

    /** Compagnies du compte avec son rôle principal dans chacune (GET /me). */
    #[Groups(['me:read'])]
    public function getCompanies(): array
    {
        return $this->companies;
    }

    public function setCompanies(array $companies): static
    {
        $this->companies = $companies;

        return $this;
    }

    #[Groups(['me:read'])]
    public function getDevice(): ?Device
    {
        return $this->activeDevice;
    }

    public function setActiveDevice(?Device $device): static
    {
        $this->activeDevice = $device;

        return $this;
    }

    /** Dépôts du compte avec son rôle dans chacun (GET /me). */
    #[Groups(['me:read'])]
    public function getSites(): array
    {
        return $this->sites;
    }

    public function setSites(array $sites): static
    {
        $this->sites = $sites;

        return $this;
    }

    public function getImpersonation(): ?ImpersonationSession
    {
        return $this->impersonation;
    }

    public function setImpersonation(?ImpersonationSession $impersonation): static
    {
        $this->impersonation = $impersonation;

        return $this;
    }

    /** Pour GET /me : l'impersonation en cours (bandeau rouge de la PWA). */
    #[Groups(['me:read'])]
    public function getCurrentImpersonation(): ?array
    {
        if (null === $this->impersonation) {
            return null;
        }

        return [
            'id' => $this->impersonation->getId()->toRfc4122(),
            'impersonator' => $this->impersonation->getImpersonatorName(),
            'writeAllowed' => $this->impersonation->isWriteAllowed(),
            'expiresAt' => $this->impersonation->getExpiresAt()->format(\DATE_ATOM),
        ];
    }
}
