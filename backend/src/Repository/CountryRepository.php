<?php

namespace App\Repository;

use App\Entity\Country;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<Country>
 */
class CountryRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, Country::class);
    }

    /** @return Country[] */
    public function actifs(): array
    {
        return $this->findBy(['active' => true], ['sortOrder' => 'ASC', 'name' => 'ASC']);
    }

    /**
     * Pays dont l'indicatif commence le numéro international (le plus long
     * gagne : +1 et +1242 ne se confondent pas). Actif ou non : désactiver un
     * pays le retire des listes sans rendre invalides les comptes existants.
     */
    public function pourTelephone(string $e164): ?Country
    {
        $chiffres = ltrim($e164, '+');
        $trouve = null;
        foreach ($this->findAll() as $country) {
            $dialCode = (string) $country->getDialCode();
            if (str_starts_with($chiffres, $dialCode) && (null === $trouve || \strlen($dialCode) > \strlen((string) $trouve->getDialCode()))) {
                $trouve = $country;
            }
        }

        return $trouve;
    }
}
