<?php

namespace App\Entity;

use ApiPlatform\Doctrine\Orm\Filter\BooleanFilter;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\Post;
use ApiPlatform\Metadata\QueryParameter;
use App\Repository\CountryRepository;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Validator\Constraints\UniqueEntity;
use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Pays pris en charge (modèle auto-moto Country) : indicatif téléphonique,
 * longueurs du numéro national, devise. DépôtPro sert plusieurs pays : les
 * numéros sont saisis « indicatif + numéro national » et stockés au format
 * international E.164 (+2290197000000). Lecture publique (écran de
 * connexion) ; le Super-admin ajoute et active les pays.
 */
#[ORM\Table(name: 'dp_country')]
#[ORM\UniqueConstraint(name: 'UNIQ_COUNTRY_ISO', columns: ['iso'])]
#[ORM\Entity(repositoryClass: CountryRepository::class)]
#[UniqueEntity(fields: ['iso'], message: 'Ce pays existe déjà.')]
#[ApiResource(
    operations: [
        new GetCollection(paginationEnabled: false),
        new Get(),
        new Post(security: "is_granted('ROLE_SUPER_ADMIN')"),
        new Patch(security: "is_granted('ROLE_SUPER_ADMIN')"),
    ],
    normalizationContext: ['groups' => ['country:read', 'id']],
    denormalizationContext: ['groups' => ['country:write']],
    order: ['sortOrder' => 'ASC', 'name' => 'ASC'],
    parameters: [
        'active' => new QueryParameter(filter: new BooleanFilter(), property: 'active'),
    ],
)]
class Country extends BaseEntity
{
    /** Code ISO 3166-1 alpha-2 (BJ, TG, CI…). */
    #[ORM\Column(type: Types::STRING, length: 2)]
    #[Groups(['country:read', 'country:write'])]
    #[Assert\NotBlank]
    #[Assert\Regex(pattern: '/^[A-Z]{2}$/', message: 'Code ISO à 2 lettres majuscules (ex. BJ).')]
    private ?string $iso = null;

    #[ORM\Column(type: Types::STRING, length: 100)]
    #[Groups(['country:read', 'country:write'])]
    #[Assert\NotBlank]
    #[Assert\Length(max: 100)]
    private ?string $name = null;

    /** Indicatif sans « + » (229 pour le Bénin). */
    #[ORM\Column(type: Types::STRING, length: 4)]
    #[Groups(['country:read', 'country:write'])]
    #[Assert\NotBlank]
    #[Assert\Regex(pattern: '/^[1-9]\d{0,3}$/', message: 'Indicatif : 1 à 4 chiffres, sans « + ».')]
    private ?string $dialCode = null;

    /** Nombres de chiffres admis pour le numéro national (Bénin : 8 ancien format, 10 depuis 2024). */
    #[ORM\Column(type: Types::JSON)]
    #[Groups(['country:read', 'country:write'])]
    #[Assert\Count(min: 1)]
    #[Assert\All([new Assert\Type('integer'), new Assert\Range(min: 4, max: 14)])]
    private array $lengths = [];

    /** Exemple de numéro national, affiché dans le champ (« 01 97 00 00 00 »). */
    #[ORM\Column(type: Types::STRING, length: 30, nullable: true)]
    #[Groups(['country:read', 'country:write'])]
    #[Assert\Length(max: 30)]
    private ?string $example = null;

    /** Devise ISO 4217 (XOF, XAF, NGN…). */
    #[ORM\Column(type: Types::STRING, length: 3)]
    #[Groups(['country:read', 'country:write'])]
    #[Assert\NotBlank]
    #[Assert\Regex(pattern: '/^[A-Z]{3}$/')]
    private ?string $currency = null;

    /** Un pays inactif n'est plus proposé dans les listes ; les comptes existants restent valides. */
    #[ORM\Column(type: Types::BOOLEAN)]
    #[Groups(['country:read', 'country:write'])]
    private bool $active = true;

    /** Ordre dans les listes (les pays les plus utilisés en tête). */
    #[ORM\Column(type: Types::SMALLINT)]
    #[Groups(['country:read', 'country:write'])]
    private int $sortOrder = 100;

    public function getIso(): ?string
    {
        return $this->iso;
    }

    public function setIso(?string $iso): static
    {
        $this->iso = null !== $iso ? strtoupper(trim($iso)) : null;

        return $this;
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

    public function getDialCode(): ?string
    {
        return $this->dialCode;
    }

    public function setDialCode(?string $dialCode): static
    {
        $this->dialCode = null !== $dialCode ? ltrim(trim($dialCode), '+') : null;

        return $this;
    }

    /** @return int[] */
    public function getLengths(): array
    {
        return $this->lengths;
    }

    /** @param int[] $longueurs */
    public function setLengths(array $lengths): static
    {
        $this->lengths = array_values(array_unique(array_map('intval', $lengths)));
        sort($this->lengths);

        return $this;
    }

    public function getExample(): ?string
    {
        return $this->example;
    }

    public function setExample(?string $example): static
    {
        $this->example = $example;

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

    public function isActive(): bool
    {
        return $this->active;
    }

    public function setActive(bool $active): static
    {
        $this->active = $active;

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
