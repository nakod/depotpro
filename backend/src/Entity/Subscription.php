<?php

namespace App\Entity;

use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\Post;
use App\Enum\Plan;
use App\Enum\SubscriptionStatus;
use App\Repository\SubscriptionRepository;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Abonnement d'une compagnie (pack + modules + nombre de sites autorisés),
 * géré par le Super-admin. Un module non souscrit répond 403
 * (App\Subscriber\ModuleSubscriber).
 */
#[ORM\Table(name: 'dp_subscription')]
#[ORM\Entity(repositoryClass: SubscriptionRepository::class)]
#[ApiResource(
    operations: [
        new GetCollection(uriTemplate: '/admin/subscriptions'),
        new Get(uriTemplate: '/admin/subscriptions/{id}'),
        new Post(uriTemplate: '/admin/subscriptions'),
        new Patch(uriTemplate: '/admin/subscriptions/{id}'),
    ],
    normalizationContext: ['groups' => ['subscription:read', 'id', 'timestamps']],
    denormalizationContext: ['groups' => ['subscription:write']],
    security: "is_granted('ROLE_SUPER_ADMIN')",
)]
class Subscription extends BaseEntity implements CompanyScopedInterface
{
    #[ORM\ManyToOne(targetEntity: Company::class)]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    #[Groups(['subscription:read', 'subscription:write'])]
    #[Assert\NotNull]
    private ?Company $company = null;

    /** Nombre de sites autorisés par l'abonnement. */
    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['subscription:read', 'subscription:write'])]
    #[Assert\PositiveOrZero]
    private int $sitesAllowed = 1;

    #[ORM\Column(type: Types::STRING, length: 20, enumType: Plan::class)]
    #[Groups(['subscription:read', 'subscription:write'])]
    private Plan $plan = Plan::PREMIUM;

    /** Modules en plus (ou à la place) de ceux du pack ; null = ceux du pack. */
    #[ORM\Column(type: Types::JSON, nullable: true)]
    #[Groups(['subscription:read', 'subscription:write'])]
    private ?array $modules = null;

    #[ORM\Column(type: Types::DATE_IMMUTABLE)]
    #[Groups(['subscription:read', 'subscription:write'])]
    private \DateTimeImmutable $startsAt;

    #[ORM\Column(type: Types::DATE_IMMUTABLE, nullable: true)]
    #[Groups(['subscription:read', 'subscription:write'])]
    private ?\DateTimeImmutable $endsAt = null;

    #[ORM\Column(type: Types::STRING, length: 20, enumType: SubscriptionStatus::class)]
    #[Groups(['subscription:read', 'subscription:write'])]
    private SubscriptionStatus $status = SubscriptionStatus::TRIAL;

    public function __construct()
    {
        parent::__construct();
        $this->startsAt = new \DateTimeImmutable('today');
    }

    public function getCompany(): ?Company
    {
        return $this->company;
    }

    public function setCompany(?Company $company): static
    {
        $this->company = $company;

        return $this;
    }

    #[Groups(['subscription:read'])]
    public function getCompanyName(): ?string
    {
        return $this->company?->getName();
    }

    public function getSitesAllowed(): int
    {
        return $this->sitesAllowed;
    }

    public function setSitesAllowed(int $sitesAllowed): static
    {
        $this->sitesAllowed = $sitesAllowed;

        return $this;
    }

    public function getPlan(): Plan
    {
        return $this->plan;
    }

    public function setPlan(Plan $plan): static
    {
        $this->plan = $plan;

        return $this;
    }

    public function getModules(): ?array
    {
        return $this->modules;
    }

    public function setModules(?array $modules): static
    {
        $this->modules = $modules;

        return $this;
    }

    /** Modules effectivement ouverts. */
    #[Groups(['subscription:read'])]
    public function getActiveModules(): array
    {
        return $this->modules ?? $this->plan->modules();
    }

    public function getStartsAt(): \DateTimeImmutable
    {
        return $this->startsAt;
    }

    public function setStartsAt(\DateTimeImmutable $startsAt): static
    {
        $this->startsAt = $startsAt;

        return $this;
    }

    public function getEndsAt(): ?\DateTimeImmutable
    {
        return $this->endsAt;
    }

    public function setEndsAt(?\DateTimeImmutable $endsAt): static
    {
        $this->endsAt = $endsAt;

        return $this;
    }

    public function getStatus(): SubscriptionStatus
    {
        return $this->status;
    }

    public function setStatus(SubscriptionStatus $status): static
    {
        $this->status = $status;

        return $this;
    }

    public function isEnVigueur(?\DateTimeImmutable $le = null): bool
    {
        $le ??= new \DateTimeImmutable('today');

        return SubscriptionStatus::SUSPENDED !== $this->status
            && $this->startsAt <= $le
            && (null === $this->endsAt || $this->endsAt >= $le);
    }
}
