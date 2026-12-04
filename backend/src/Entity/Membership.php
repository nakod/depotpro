<?php

namespace App\Entity;

use ApiPlatform\Doctrine\Orm\Filter\ExactFilter;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\QueryParameter;
use App\Enum\MemberRole;
use App\Enum\MembershipStatus;
use App\Repository\MembershipRepository;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Validator\Constraints as Assert;
use Symfony\Component\Validator\Context\ExecutionContextInterface;

/**
 * Rattachement d'un utilisateur à une compagnie, avec ou sans site :
 *  - site_id NULL : rôle de compagnie (OWNER, DIRECTOR), valable sur tous les sites ;
 *  - site_id renseigné : rôle de site (MANAGER, SELLER, STOREKEEPER), ce site
 *    appartient à la compagnie.
 */
#[ORM\Table(name: 'dp_membership')]
#[ORM\UniqueConstraint(name: 'UNIQ_MEMBERSHIP', columns: ['user_id', 'company_id', 'site_id', 'role'])]
#[ORM\Entity(repositoryClass: MembershipRepository::class)]
#[ApiResource(
    operations: [
        new GetCollection(security: "is_granted('ROLE_MANAGER') or is_granted('ROLE_SUPER_ADMIN')"),
        new Get(security: "is_granted('ROLE_MANAGER') or is_granted('ROLE_SUPER_ADMIN')"),
        // Suspendre / réactiver, changer de rôle (voter : un gérant ne touche pas au propriétaire).
        new Patch(security: "is_granted('MEMBERSHIP_EDIT', object)"),
    ],
    normalizationContext: ['groups' => ['member:read', 'id']],
    denormalizationContext: ['groups' => ['member:write']],
    parameters: [
        'role' => new QueryParameter(filter: new ExactFilter(), property: 'role'),
        'status' => new QueryParameter(filter: new ExactFilter(), property: 'status'),
    ],
)]
class Membership extends BaseEntity implements CompanyScopedInterface
{
    use CompanyScopedTrait;

    #[ORM\ManyToOne(targetEntity: User::class)]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    #[Groups(['member:read'])]
    private ?User $user = null;

    /** Site du rôle de site ; NULL pour un rôle de compagnie (tous les sites). */
    #[ORM\ManyToOne(targetEntity: Site::class)]
    #[ORM\JoinColumn(nullable: true, onDelete: 'CASCADE')]
    #[Groups(['member:read', 'member:write'])]
    private ?Site $site = null;

    #[ORM\Column(type: Types::STRING, length: 20, enumType: MemberRole::class)]
    #[Groups(['member:read', 'member:write'])]
    private MemberRole $role = MemberRole::SELLER;

    #[ORM\Column(type: Types::STRING, length: 20, enumType: MembershipStatus::class)]
    #[Groups(['member:read', 'member:write'])]
    private MembershipStatus $status = MembershipStatus::ACTIVE;

    public function __construct(?User $user = null, ?Company $company = null, MemberRole $role = MemberRole::SELLER, ?Site $site = null)
    {
        parent::__construct();
        $this->user = $user;
        $this->company = $company;
        $this->role = $role;
        $this->site = $site;
    }

    #[Assert\Callback]
    public function validateScope(ExecutionContextInterface $context): void
    {
        if ($this->role->isCompanyRole() && null !== $this->site) {
            $context->buildViolation('Un rôle de compagnie ne porte pas de site.')->atPath('site')->addViolation();
        }
        if ($this->role->isSiteRole() && null === $this->site) {
            $context->buildViolation('Un rôle de site exige un site.')->atPath('site')->addViolation();
        }
        if (null !== $this->site && null !== $this->company && !$this->site->getCompany()?->getId()?->equals($this->company->getId())) {
            $context->buildViolation('Ce site appartient à une autre compagnie.')->atPath('site')->addViolation();
        }
    }

    public function getUser(): ?User
    {
        return $this->user;
    }

    public function setUser(?User $user): static
    {
        $this->user = $user;

        return $this;
    }

    public function getSite(): ?Site
    {
        return $this->site;
    }

    public function setSite(?Site $site): static
    {
        $this->site = $site;

        return $this;
    }

    /** Nom du site du rattachement ; NULL pour un rôle de compagnie (tous les sites). */
    #[Groups(['member:read'])]
    public function getSiteName(): ?string
    {
        return $this->site?->getName();
    }

    public function getRole(): MemberRole
    {
        return $this->role;
    }

    public function setRole(MemberRole $role): static
    {
        $this->role = $role;

        return $this;
    }

    public function getStatus(): MembershipStatus
    {
        return $this->status;
    }

    public function setStatus(MembershipStatus $status): static
    {
        $this->status = $status;

        return $this;
    }

    public function isActive(): bool
    {
        return MembershipStatus::ACTIVE === $this->status;
    }
}
