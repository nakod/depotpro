<?php

namespace App\State\Processor;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\ImpersonationSession;
use App\Service\AuditLogger;
use App\Service\SiteContext;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

/**
 * DELETE /api/support/impersonations/{id} : fin de session. Appelé avec le
 * jeton emprunté (bouton « Quitter » du bandeau) ou par l'impersonateur.
 *
 * @implements ProcessorInterface<ImpersonationSession, null>
 */
class ImpersonationEndProcessor implements ProcessorInterface
{
    public function __construct(
        private readonly SiteContext $context,
        private readonly EntityManagerInterface $em,
        private readonly AuditLogger $audit,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): mixed
    {
        $moi = $this->context->requireUser();
        $autorise = $moi->getImpersonation()?->getId()->equals($data->getId())
            || $data->getImpersonatorId()->equals($moi->getId())
            || ($moi->isSuperAdmin() && null === $moi->getImpersonation());
        if (!$autorise) {
            throw new AccessDeniedHttpException('Vous ne pouvez pas terminer cette session.');
        }
        $data->end();
        $this->audit->journaliser('impersonation.end', null, $data->getSite(), 'session_impersonation', $data->getId()->toRfc4122(), null, ['duree' => $data->getDurationMinutes()])
            ->setImpersonator($data->getImpersonatorId(), $data->getImpersonatorName());
        $this->em->flush();

        return null;
    }
}
