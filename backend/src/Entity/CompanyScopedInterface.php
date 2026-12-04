<?php

namespace App\Entity;

/**
 * Entité rattachée à une compagnie : filtrée par App\Doctrine\Filter\SiteFilter,
 * compagnie renseignée automatiquement à la création (App\Subscriber\EntitySubscriber).
 */
interface CompanyScopedInterface
{
    public function getCompany(): ?Company;

    public function setCompany(?Company $company): static;
}
