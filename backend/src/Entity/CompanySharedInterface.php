<?php

namespace App\Entity;

/**
 * Entité commune à la plateforme (compagnie nulle : catalogue commun) ou propre
 * à une compagnie : le filtre laisse voir les lignes de la compagnie active ET
 * les lignes communes.
 */
interface CompanySharedInterface extends CompanyScopedInterface
{
}
