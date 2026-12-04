<?php

namespace App\Service;

use App\Repository\CountryRepository;

/**
 * Numéros de téléphone multi-pays : un numéro de compte est stocké au
 * format international E.164 (+229…) et doit appartenir à un pays actif de
 * dp_pays, avec une longueur de numéro national admise pour ce pays.
 */
class PhoneService
{
    public function __construct(private readonly CountryRepository $country)
    {
    }

    /** Message d'erreur si le numéro international ne convient pas, sinon null. */
    public function erreur(?string $e164): ?string
    {
        if (null === $e164 || '' === $e164) {
            return null;
        }
        if (1 !== preg_match('/^\+[1-9]\d{6,14}$/', $e164)) {
            return 'Numéro au format international, ex. +2290197000000.';
        }
        $country = $this->country->pourTelephone($e164);
        if (null === $country) {
            return 'Cet indicatif n\'est pas pris en charge. Choisissez un pays de la liste.';
        }
        $national = substr($e164, 1 + \strlen((string) $country->getDialCode()));
        if (!\in_array(\strlen($national), $country->getLengths(), true)) {
            return \sprintf('Numéro %s : %s chiffres attendus après +%s.', $country->getName(), implode(' ou ', $country->getLengths()), $country->getDialCode());
        }

        return null;
    }
}
