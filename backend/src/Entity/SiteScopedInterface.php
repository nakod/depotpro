<?php

namespace App\Entity;

/**
 * Entité rattachée à un dépôt : filtrée par App\Doctrine\Filter\DepotFilter,
 * dépôt renseigné automatiquement à la création (App\Subscriber\EntitySubscriber).
 */
interface SiteScopedInterface
{
    public function getSite(): ?Site;

    public function setSite(?Site $site): static;
}
