<?php

namespace App\Subscriber;

use App\Entity\User;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\EventDispatcher\EventSubscriberInterface;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\KernelEvents;

/**
 * Garde-fous de l'impersonation (modèle qoutur ImpersonationGuardSubscriber) :
 *  - toujours refusé : code / mot de passe, rôles et rattachements, nouvelle
 *    impersonation, synchronisation hors ligne, comptes ;
 *  - toute autre écriture refusée si la session n'est pas « en écriture »
 *    (seul un Super-admin peut l'ouvrir) ;
 *  - fin de session (DELETE) toujours permise.
 */
class ImpersonationGuardSubscriber implements EventSubscriberInterface
{
    private const ECRITURES = ['POST', 'PUT', 'PATCH', 'DELETE'];

    /** Chemins interdits en impersonation, quel que soit le mode. */
    private const SENSIBLES = [
        '#^/api/me/password#',
        '#^/api/users#',
        '#^/api/memberships#',
        '#^/api/support/impersonations$#',
        '#^/api/sync$#',
        '#^/api/admin/#',
        '#^/api/auth/refresh#',
    ];

    public function __construct(private readonly Security $security)
    {
    }

    public static function getSubscribedEvents(): array
    {
        // Après le pare-feu (8) et le filtre de dépôt (6).
        return [KernelEvents::REQUEST => ['onKernelRequest', 5]];
    }

    public function onKernelRequest(RequestEvent $event): void
    {
        if (!$event->isMainRequest()) {
            return;
        }
        $request = $event->getRequest();
        if (!\in_array($request->getMethod(), self::ECRITURES, true)) {
            return;
        }
        $user = $this->security->getUser();
        if (!$user instanceof User || null === ($session = $user->getImpersonation())) {
            return;
        }

        $path = $request->getPathInfo();
        if ('DELETE' === $request->getMethod() && preg_match('#^/api/support/impersonations/#', $path)) {
            return;
        }
        foreach (self::SENSIBLES as $pattern) {
            if (preg_match($pattern, $path)) {
                throw new AccessDeniedHttpException("Action interdite pendant une session d'assistance.");
            }
        }
        if (!$session->isWriteAllowed()) {
            throw new AccessDeniedHttpException("Session d'assistance en lecture seule : aucune modification possible.");
        }
    }
}
