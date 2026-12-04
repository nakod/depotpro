<?php

namespace App\Doctrine\Extension;

use ApiPlatform\Doctrine\Orm\Extension\QueryCollectionExtensionInterface;
use ApiPlatform\Doctrine\Orm\Extension\QueryItemExtensionInterface;
use ApiPlatform\Doctrine\Orm\Util\QueryNameGeneratorInterface;
use ApiPlatform\Metadata\Operation;
use App\Entity\Company;
use App\Entity\Site;
use App\Entity\Membership;
use App\Entity\Payment;
use App\Entity\CashSession;
use App\Entity\SoftDeletableInterface;
use App\Entity\User;
use App\Entity\Sale;
use App\Enum\MembershipStatus;
use App\Service\SiteContext;
use Doctrine\ORM\QueryBuilder;

/**
 * Restrictions de lecture par rôle (modèle auto-moto OwnerExtension,
 * UserExtension), en complément du filtre SQL de compagnie/site :
 *  - Company, Site : ses compagnies / ses dépôts (Super-admin : tout) ;
 *  - Utilisateur, Membership : les membres de sa compagnie, ou de son site
 *    pour un rôle de site ;
 *  - SessionCaisse, Vente, Paiement : un vendeur ne voit que les siens ;
 *  - référentiel : les fiches supprimées sont masquées, sauf en synchro
 *    différentielle (updated[after]) ou avec ?supprimes=1.
 */
class RestrictionExtension implements QueryCollectionExtensionInterface, QueryItemExtensionInterface
{
    private const PROPRES_AU_VENDEUR = [CashSession::class, Sale::class, Payment::class];

    public function __construct(private readonly SiteContext $context)
    {
    }

    public function applyToCollection(QueryBuilder $queryBuilder, QueryNameGeneratorInterface $queryNameGenerator, string $resourceClass, ?Operation $operation = null, array $context = []): void
    {
        $this->restreindre($queryBuilder, $queryNameGenerator, $resourceClass, $operation);

        if (is_subclass_of($resourceClass, SoftDeletableInterface::class)) {
            $filters = $context['filters'] ?? [];
            if (!isset($filters['updated']) && empty($filters['supprimes'])) {
                $queryBuilder->andWhere($queryBuilder->getRootAliases()[0].'.deletedAt IS NULL');
            }
        }
    }

    public function applyToItem(QueryBuilder $queryBuilder, QueryNameGeneratorInterface $queryNameGenerator, string $resourceClass, array $identifiers, ?Operation $operation = null, array $context = []): void
    {
        $this->restreindre($queryBuilder, $queryNameGenerator, $resourceClass, $operation);
    }

    private function restreindre(QueryBuilder $qb, QueryNameGeneratorInterface $names, string $resourceClass, ?Operation $operation): void
    {
        $user = $this->context->getUser();
        if (null === $user) {
            return;
        }
        $root = $qb->getRootAliases()[0];
        $admin = $user->isSuperAdmin() && null === $user->getImpersonation();

        if (Company::class === $resourceClass && !$admin) {
            $this->membreDeCompagnies($qb, $names, $user, $root);

            return;
        }

        if (Site::class === $resourceClass && !$admin) {
            if (!$user->hasCompanyRole()) {
                // Un rôle de site ne voit que ses dépôts.
                $m = $names->generateJoinAlias('m');
                $p = $names->generateParameterName('me');
                $s = $names->generateParameterName('active');
                $qb->andWhere(\sprintf('EXISTS (SELECT 1 FROM %s %s WHERE %s.site = %s AND %s.user = :%s AND %s.status = :%s)', Membership::class, $m, $m, $root, $m, $p, $m, $s))
                    ->setParameter($p, $user->getId(), 'uuid')
                    ->setParameter($s, MembershipStatus::ACTIVE->value);
            }

            return;
        }

        if (Membership::class === $resourceClass && !$admin) {
            if (!$user->hasCompanyRole() && null !== ($site = $user->getActiveSite())) {
                $m = $names->generateJoinAlias('sm');
                $p = $names->generateParameterName('site');
                $qb->andWhere(\sprintf('%s.site = :%s', $root, $p))->setParameter($p, $site->getId(), 'uuid');
            }

            return;
        }

        if (User::class === $resourceClass && !$admin) {
            if (null !== ($company = $user->getActiveCompany())) {
                $m = $names->generateJoinAlias('m');
                $p = $names->generateParameterName('company');
                $clause = \sprintf('EXISTS (SELECT 1 FROM %s %s WHERE %s.user = %s AND %s.company = :%s', Membership::class, $m, $m, $root, $m, $p);
                if (null !== ($site = $user->getActiveSite())) {
                    $s = $names->generateParameterName('site');
                    $clause .= \sprintf(' AND (%s.site = :%s OR %s.site IS NULL))', $m, $s, $m);
                    $qb->andWhere($clause)->setParameter($p, $company->getId(), 'uuid')->setParameter($s, $site->getId(), 'uuid');
                } else {
                    $qb->andWhere($clause.')')->setParameter($p, $company->getId(), 'uuid');
                }
            }

            return;
        }

        if (\in_array($resourceClass, self::PROPRES_AU_VENDEUR, true) && !$this->context->isManager()) {
            $p = $names->generateParameterName('me');
            $qb->andWhere(\sprintf('%s.user = :%s', $root, $p))->setParameter($p, $user->getId(), 'uuid');
        }
    }

    private function membreDeCompagnies(QueryBuilder $qb, QueryNameGeneratorInterface $names, User $user, string $root): void
    {
        $m = $names->generateJoinAlias('m');
        $p = $names->generateParameterName('me');
        $s = $names->generateParameterName('active');
        $qb->andWhere(\sprintf('EXISTS (SELECT 1 FROM %s %s WHERE %s.company = %s AND %s.user = :%s AND %s.status = :%s)', Membership::class, $m, $m, $root, $m, $p, $m, $s))
            ->setParameter($p, $user->getId(), 'uuid')
            ->setParameter($s, MembershipStatus::ACTIVE->value);
    }
}
