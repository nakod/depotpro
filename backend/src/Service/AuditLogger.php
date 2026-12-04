<?php

namespace App\Service;

use App\Entity\Site;
use App\Entity\AuditLog;
use App\Entity\User;
use App\Logger\Log;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpFoundation\RequestStack;

/**
 * Écrit le journal d'audit (modèle auto-moto AuditLogger) dans la
 * transaction en cours : identité utilisée + intervenant réel en impersonation.
 */
class AuditLogger
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly SiteContext $context,
        private readonly RequestStack $requestStack,
        private readonly Log $log,
    ) {
    }

    public function journaliser(
        string $action,
        ?User $user = null,
        ?Site $site = null,
        ?string $resource = null,
        ?string $resourceId = null,
        ?array $oldValues = null,
        ?array $newValues = null,
    ): AuditLog {
        $user ??= $this->context->getUser();
        $entree = (new AuditLog($action))
            ->setUser($user)
            ->setResource($resource, $resourceId)
            ->setChangements($oldValues, $newValues)
            ->setIp($this->requestStack->getMainRequest()?->getClientIp());
        $entree->setSite($site ?? $this->context->getSite());

        $imp = $user?->getImpersonation() ?? $this->context->getImpersonation();
        if (null !== $imp) {
            $entree->setImpersonator($imp->getImpersonatorId(), $imp->getImpersonatorName());
        }

        $this->em->persist($entree);
        $this->log->audit($action, ['resource' => $resource, 'id' => $resourceId, 'newValues' => $newValues]);

        return $entree;
    }
}
