<?php

namespace App\Entity;

use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Delete;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Post;
use App\Repository\SupportAssignmentRepository;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Dépôts confiés à un membre du Support (le Super-admin les voit tous).
 */
#[ORM\Table(name: 'dp_support_assignment')]
#[ORM\UniqueConstraint(name: 'UNIQ_SUPPORT_SITE', columns: ['user_id', 'site_id'])]
#[ORM\Entity(repositoryClass: SupportAssignmentRepository::class)]
#[ApiResource(
    operations: [
        new GetCollection(uriTemplate: '/admin/support_assignments'),
        new Post(uriTemplate: '/admin/support_assignments'),
        new Delete(uriTemplate: '/admin/support_assignments/{id}'),
    ],
    normalizationContext: ['groups' => ['support_assignment:read', 'id']],
    denormalizationContext: ['groups' => ['support_assignment:write']],
    security: "is_granted('ROLE_SUPER_ADMIN')",
)]
class SupportAssignment extends BaseEntity
{
    #[ORM\ManyToOne(targetEntity: User::class)]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    #[Groups(['support_assignment:read', 'support_assignment:write'])]
    #[Assert\NotNull]
    private ?User $user = null;

    #[ORM\ManyToOne(targetEntity: Site::class)]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    #[Groups(['support_assignment:read', 'support_assignment:write'])]
    #[Assert\NotNull]
    private ?Site $site = null;

    public function __construct(?User $user = null, ?Site $site = null)
    {
        parent::__construct();
        $this->user = $user;
        $this->site = $site;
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
}
