<?php

namespace App\Entity;

use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/**
 * Compteur de numérotation sans trou (modèle auto-moto) : lu sous verrou
 * (SELECT … FOR UPDATE) dans la transaction de l'écriture.
 */
#[ORM\Table(name: 'dp_sequence')]
#[ORM\UniqueConstraint(name: 'UNIQ_SEQUENCE', columns: ['site_id', 'name'])]
#[ORM\Entity]
class Sequence extends BaseEntity implements SiteScopedInterface
{
    use SiteScopedTrait;

    #[ORM\Column(type: Types::STRING, length: 40)]
    private string $name;

    #[ORM\Column(type: Types::INTEGER)]
    private int $value = 0;

    public function __construct(Site $site, string $name)
    {
        parent::__construct();
        $this->site = $site;
        $this->name = $name;
    }

    public function getName(): string
    {
        return $this->name;
    }

    public function getValue(): int
    {
        return $this->value;
    }

    public function next(): int
    {
        return ++$this->value;
    }
}
