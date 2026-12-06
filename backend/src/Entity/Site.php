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
use App\Enum\SiteStatus;
use App\Repository\SiteRepository;
use App\State\Processor\AdminSiteProcessor;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Un dépôt de boissons. Les membres ne voient que leurs dépôts
 * (App\Doctrine\Extension\DepotExtension) ; le Super-admin les administre
 * tous par /api/admin/sites (Lot 13).
 */
#[ORM\Table(name: 'dp_site')]
#[ORM\Entity(repositoryClass: SiteRepository::class)]
#[ApiResource(
    operations: [
        new GetCollection(security: "is_granted('ROLE_USER')"),
        new Get(security: "is_granted('SITE_VIEW', object)"),
        new Patch(security: "is_granted('SITE_EDIT', object)"),
        // Back-office Super-admin (filtre dépôt levé).
        new GetCollection(uriTemplate: '/admin/sites', security: "is_granted('ROLE_SUPER_ADMIN')",
            normalizationContext: ['groups' => ['site:read', 'site:admin', 'id', 'timestamps']], name: 'admin_sites'),
        new Post(uriTemplate: '/admin/sites', security: "is_granted('ROLE_SUPER_ADMIN')",
            denormalizationContext: ['groups' => ['site:write', 'site:admin:write']],
            normalizationContext: ['groups' => ['site:read', 'site:admin', 'id', 'timestamps']],
            processor: AdminSiteProcessor::class, name: 'admin_site_create'),
        new Patch(uriTemplate: '/admin/sites/{id}', security: "is_granted('ROLE_SUPER_ADMIN')",
            denormalizationContext: ['groups' => ['site:write', 'site:admin:write']],
            normalizationContext: ['groups' => ['site:read', 'site:admin', 'id', 'timestamps']],
            processor: AdminSiteProcessor::class, name: 'admin_site_edit'),
    ],
    normalizationContext: ['groups' => ['site:read', 'id', 'timestamps']],
    denormalizationContext: ['groups' => ['site:write']],
    order: ['name' => 'ASC'],
    parameters: [
        'q' => new QueryParameter(filter: new FreeTextQueryFilter(new OrFilter(new PartialSearchFilter())), properties: ['name', 'city', 'phone']),
    ],
)]
class Site extends BaseEntity implements CompanyScopedInterface
{
    #[ORM\ManyToOne(targetEntity: Company::class)]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    #[Groups(['site:read', 'me:read', 'site:admin:write'])]
    private ?Company $company = null;

    #[ORM\Column(type: Types::STRING, length: 150)]
    #[Groups(['site:read', 'site:write', 'me:read'])]
    #[Assert\NotBlank]
    #[Assert\Length(max: 150)]
    private ?string $name = null;

    #[ORM\Column(type: Types::STRING, length: 100, nullable: true)]
    #[Groups(['site:read', 'site:write', 'me:read'])]
    #[Assert\Length(max: 100)]
    private ?string $city = null;

    #[ORM\Column(type: Types::STRING, length: 255, nullable: true)]
    #[Groups(['site:read', 'site:write'])]
    #[Assert\Length(max: 255)]
    private ?string $address = null;

    /** Pays du dépôt : indicatif proposé par défaut pour les numéros de ce dépôt. */
    #[ORM\ManyToOne(targetEntity: Country::class)]
    #[ORM\JoinColumn(nullable: true, onDelete: 'SET NULL')]
    #[Groups(['site:read', 'site:admin:write'])]
    private ?Country $country = null;

    #[ORM\Column(type: Types::STRING, length: 25, nullable: true)]
    #[Groups(['site:read', 'site:write'])]
    private ?string $phone = null;

    /** Consigne d'un casier (bouteilles + caisse), en FCFA. */
    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['site:read', 'site:write', 'me:read'])]
    #[Assert\PositiveOrZero]
    private int $crateDeposit = 3600;

    /** Délai avant relance pour les emballages non rendus. */
    #[ORM\Column(type: Types::INTEGER)]
    #[Groups(['site:read', 'site:write'])]
    #[Assert\Positive]
    private int $returnDelayDays = 15;

    /** {"jour":"07:00-19:00","soir":"19:00-23:00"} */
    #[ORM\Column(type: Types::JSON)]
    #[Groups(['site:read', 'site:write'])]
    private array $shiftHours = ['day' => '07:00-19:00', 'evening' => '19:00-23:00'];

    /**
     * Préférences d'alerte (Lot 10) : types activés, destinataires WhatsApp,
     * heure du rapport journalier.
     */
    #[ORM\Column(type: Types::JSON)]
    #[Groups(['site:read', 'site:write'])]
    private array $alertPreferences = [
        'types' => ['low_stock', 'count_discrepancy', 'receipt_discrepancy', 'cash_discrepancy', 'credit_limit_exceeded', 'negative_stock', 'off_hours', 'rejected_operation', 'unmatched_payment', 'sale_cancellation'],
        'recipients' => [],
        'reportTime' => '22:00',
    ];

    /**
     * Réglages du site (lot 11, maquette parametres.html) : IFU, horaires
     * d'ouverture et de fermeture, modes de paiement acceptés (espèces
     * toujours), fond de caisse habituel, blocage de la
     * vente au-delà du plafond.
     */
    public const SETTINGS_DEFAUT = [
        'ifu' => null,
        'openingTime' => null,
        'closingTime' => null,
        'paymentMethods' => ['cash', 'mtn_momo', 'moov_money', 'credit'],
        'defaultFloat' => 0,
        'blockOverLimit' => true,
    ];

    #[ORM\Column(type: Types::JSON)]
    private array $settings = [];

    #[ORM\Column(type: Types::STRING, length: 20, enumType: SiteStatus::class)]
    #[Groups(['site:read', 'site:admin:write'])]
    private SiteStatus $status = SiteStatus::ACTIVE;

    public function getCompany(): ?Company
    {
        return $this->company;
    }

    public function setCompany(?Company $company): static
    {
        $this->company = $company;

        return $this;
    }

    #[Groups(['site:read', 'me:read'])]
    public function getCompanyName(): ?string
    {
        return $this->company?->getName();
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

    public function getCountry(): ?Country
    {
        return $this->country;
    }

    public function setCountry(?Country $country): static
    {
        $this->country = $country;

        return $this;
    }

    /** Code ISO du pays (BJ…), pour préremplir l'indicatif dans la PWA. */
    #[Groups(['site:read', 'me:read'])]
    public function getCountryIso(): ?string
    {
        return $this->country?->getIso();
    }

    public function getCity(): ?string
    {
        return $this->city;
    }

    public function setCity(?string $city): static
    {
        $this->city = $city;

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

    public function getAddress(): ?string
    {
        return $this->address;
    }

    public function setAddress(?string $address): static
    {
        $this->address = $address;

        return $this;
    }

    public function getCrateDeposit(): int
    {
        return $this->crateDeposit;
    }

    public function setCrateDeposit(int $crateDeposit): static
    {
        $this->crateDeposit = $crateDeposit;

        return $this;
    }

    public function getReturnDelayDays(): int
    {
        return $this->returnDelayDays;
    }

    public function setReturnDelayDays(int $returnDelayDays): static
    {
        $this->returnDelayDays = $returnDelayDays;

        return $this;
    }

    public function getShiftHours(): array
    {
        return $this->shiftHours;
    }

    public function setShiftHours(array $shiftHours): static
    {
        $this->shiftHours = $shiftHours;

        return $this;
    }

    #[Groups(['site:read', 'me:read'])]
    public function getSettings(): array
    {
        return array_merge(self::SETTINGS_DEFAUT, array_intersect_key($this->settings, self::SETTINGS_DEFAUT));
    }

    /** Fusionne les réglages reçus avec les réglages actuels ; espèces toujours acceptées. */
    #[Groups(['site:write'])]
    public function setSettings(array $settings): static
    {
        $s = array_merge($this->getSettings(), array_intersect_key($settings, self::SETTINGS_DEFAUT));
        $modes = array_values(array_intersect(['cash', 'mtn_momo', 'moov_money', 'credit', 'bank_transfer'], (array) $s['paymentMethods']));
        $s['paymentMethods'] = array_values(array_unique(array_merge(['cash'], $modes)));
        foreach (['openingTime', 'closingTime'] as $h) {
            $s[$h] = \is_string($s[$h]) && preg_match('/^\d{2}:\d{2}$/', $s[$h]) ? $s[$h] : null;
        }
        foreach (['ifu'] as $k) {
            $s[$k] = null === $s[$k] || '' === trim((string) $s[$k]) ? null : mb_substr(trim((string) $s[$k]), 0, 30);
        }
        $s['defaultFloat'] = max(0, (int) $s['defaultFloat']);
        $s['blockOverLimit'] = (bool) $s['blockOverLimit'];
        $this->settings = $s;

        return $this;
    }

    public function accepteMode(string $mode): bool
    {
        return \in_array($mode, $this->getSettings()['paymentMethods'], true);
    }

    public function getAlertPreferences(): array
    {
        return $this->alertPreferences;
    }

    public function setAlertPreferences(array $alertPreferences): static
    {
        $this->alertPreferences = array_merge($this->alertPreferences, $alertPreferences);

        return $this;
    }

    public function isAlerteActive(string $type): bool
    {
        return \in_array($type, $this->alertPreferences['types'] ?? [], true);
    }

    /** @return string[] numéros WhatsApp des destinataires */
    public function getDestinatairesAlertes(): array
    {
        return array_values(array_filter((array) ($this->alertPreferences['recipients'] ?? [])));
    }

    public function getStatus(): SiteStatus
    {
        return $this->status;
    }

    public function setStatus(SiteStatus $status): static
    {
        $this->status = $status;

        return $this;
    }

    public function isActive(): bool
    {
        return SiteStatus::ACTIVE === $this->status;
    }

    /**
     * Vrai si l'heure donnée tombe dans une des plages d'ouverture des équipes.
     */
    public function isWithinHours(\DateTimeInterface $moment): bool
    {
        $hm = $moment->format('H:i');
        // Horaires d'ouverture et de fermeture du site (lot 11) : ils priment sur les plages des équipes.
        $o = $this->getSettings()['openingTime'];
        $f = $this->getSettings()['closingTime'];
        if (null !== $o && null !== $f) {
            return $o <= $f ? ($hm >= $o && $hm <= $f) : ($hm >= $o || $hm <= $f);
        }
        foreach ($this->shiftHours as $plage) {
            if (!\is_string($plage) || !preg_match('/^(\d{2}:\d{2})-(\d{2}:\d{2})$/', $plage, $m)) {
                continue;
            }
            if ($m[1] <= $m[2] ? ($hm >= $m[1] && $hm <= $m[2]) : ($hm >= $m[1] || $hm <= $m[2])) {
                return true;
            }
        }

        return [] === $this->shiftHours;
    }
}
