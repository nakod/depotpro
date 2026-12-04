<?php

namespace App\Logger;

use App\Entity\User;
use Monolog\Attribute\AsMonologProcessor;
use Monolog\LogRecord;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\RequestStack;

/**
 * Ajoute à chaque ligne de journal l'utilisateur, le dépôt actif et l'IP
 * (modèle mimmo SessionRequestProcessor, sans session : lu dans le jeton).
 */
#[AsMonologProcessor]
final class SessionRequestProcessor
{
    public function __construct(
        private readonly Security $security,
        private readonly RequestStack $requestStack,
    ) {
    }

    public function __invoke(LogRecord $record): LogRecord
    {
        $user = null;
        try {
            $user = $this->security->getUser();
        } catch (\Throwable) {
        }
        $extra = $record->extra;
        if ($user instanceof User) {
            $extra['user'] = $user->getUserIdentifier();
            $extra['site'] = $user->getActiveSite()?->getId()->toRfc4122();
            if (null !== $user->getImpersonation()) {
                $extra['impersonator'] = $user->getImpersonation()->getImpersonatorName();
            }
        }
        $request = $this->requestStack->getMainRequest();
        if (null !== $request) {
            $extra['ip'] = $request->getClientIp();
        }

        return $record->with(extra: $extra);
    }
}
