<?php

namespace App\Doctrine\Filter;

use App\Entity\CompanyScopedInterface;
use App\Entity\CompanySharedInterface;
use App\Entity\SiteScopedInterface;
use App\Entity\SiteSharedInterface;
use Doctrine\ORM\Mapping\ClassMetadata;
use Doctrine\ORM\Query\Filter\SQLFilter;

/**
 * Isolation par compagnie ET par site (modèle auto-moto SchoolFilter). MySQL n'a
 * pas de sécurité au niveau des lignes : ce filtre ajoute la condition à toute
 * requête Doctrine (jointures comprises), un oubli dans le code ne fait donc
 * rien fuiter. Activé par App\Subscriber\SiteFilterSubscriber.
 *
 *  - entité rattachée à un site : site actif uniquement ; en vue « Tous les
 *    sites » (OWNER / DIRECTOR sans site actif), tous les sites de la compagnie ;
 *  - entité rattachée à une compagnie : compagnie active uniquement ;
 *  - entité commune (compagnie nulle / site nul) : aussi les lignes communes.
 *    Le catalogue commun de la plateforme (compagnie nulle) reste visible.
 */
class SiteFilter extends SQLFilter
{
    /** Valeur du paramètre « site » pour la vue « Tous les sites » (lecture). */
    public const TOUS_LES_SITES = 'ALL';

    public function addFilterConstraint(ClassMetadata $targetEntity, string $targetTableAlias): string
    {
        $class = $targetEntity->getReflectionClass();
        $conditions = [];

        if ($class->implementsInterface(CompanyScopedInterface::class)) {
            $column = $targetTableAlias.'.company_id';
            $equal = \sprintf('%s = UNHEX(%s)', $column, $this->getParameter('company'));
            $conditions[] = $class->implementsInterface(CompanySharedInterface::class)
                ? \sprintf('(%s OR %s IS NULL)', $equal, $column)
                : $equal;
        }

        if ($class->implementsInterface(SiteScopedInterface::class)) {
            $column = $targetTableAlias.'.site_id';
            $site = $this->getParameter('site');
            $equal = trim($site, "'\"") === self::TOUS_LES_SITES
                // Vue « Tous les sites » (OWNER / DIRECTOR) : sites de la compagnie active.
                ? \sprintf('%s IN (SELECT dp_fs.id FROM dp_site dp_fs WHERE dp_fs.company_id = UNHEX(%s))', $column, $this->getParameter('company'))
                : \sprintf('%s = UNHEX(%s)', $column, $site);
            $conditions[] = $class->implementsInterface(SiteSharedInterface::class)
                ? \sprintf('(%s OR %s IS NULL)', $equal, $column)
                : $equal;
        }

        return [] === $conditions ? '' : '('.implode(') AND (', $conditions).')';
    }
}
