<?php

namespace App\Entity;

/**
 * Entité commune à la plateforme (dépôt nul) ou propre à un dépôt : le filtre
 * laisse voir les lignes du dépôt actif ET les lignes communes.
 */
interface SiteSharedInterface extends SiteScopedInterface
{
}
