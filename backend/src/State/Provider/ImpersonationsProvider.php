<?php

namespace App\State\Provider;

use ApiPlatform\Metadata\CollectionOperationInterface;
use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProviderInterface;
use App\Entity\ImpersonationSession;
use App\Repository\ImpersonationSessionRepository;
use App\Service\SiteContext;
use Symfony\Component\Uid\Uuid;

/**
 * Journal des impersonations :
 *  - /support/impersonations : les sessions de l'impersonateur connecté ;
 *  - /admin/impersonations : toutes (Super-admin) ;
 *  - /impersonations : celles faites sur le dépôt du propriétaire.
 *
 * @implements ProviderInterface<ImpersonationSession>
 */
class ImpersonationsProvider implements ProviderInterface
{
    public function __construct(
        private readonly ImpersonationSessionRepository $sessions,
        private readonly SiteContext $context,
    ) {
    }

    public function provide(Operation $operation, array $uriVariables = [], array $context = []): object|array|null
    {
        if (!$operation instanceof CollectionOperationInterface) {
            $id = $uriVariables['id'] ?? null;

            return $id instanceof Uuid || (\is_string($id) && Uuid::isValid($id)) ? $this->sessions->find($id instanceof Uuid ? $id : Uuid::fromString($id)) : null;
        }

        $qb = $this->sessions->createQueryBuilder('s')->orderBy('s.startsAt', 'DESC')->setMaxResults(200);
        $user = $this->context->requireUser();
        switch ($operation->getName()) {
            case 'impersonations_support':
                $qb->andWhere('s.impersonatorId = :me')->setParameter('me', $user->getId(), 'uuid');
                break;
            case 'impersonations_site':
                $qb->andWhere('s.site = :d')->setParameter('d', $this->context->requireDepot()->getId(), 'uuid');
                break;
        }

        return $qb->getQuery()->getResult();
    }
}
