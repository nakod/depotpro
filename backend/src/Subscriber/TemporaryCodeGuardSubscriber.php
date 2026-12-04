<?php

namespace App\Subscriber;

use App\Entity\User;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\EventDispatcher\EventSubscriberInterface;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\KernelEvents;

/**
 * Code provisoire (première connexion, code réinitialisé) : tant que
 * l'utilisateur n'a pas choisi son code personnel, l'API ne répond qu'à
 * GET /api/me et PATCH /api/me/password. La PWA le redirige vers
 * l'écran « Choisissez votre code » ; ce garde empêche de le contourner.
 * Les opérations hors ligne en attente restent dans la file de l'appareil
 * et partent une fois le code choisi.
 */
class TemporaryCodeGuardSubscriber implements EventSubscriberInterface
{
    private const AUTORISES = [
        'GET /api/me',
        'PATCH /api/me/password',
    ];

    public function __construct(private readonly Security $security)
    {
    }

    public static function getSubscribedEvents(): array
    {
        // Après le pare-feu (8), comme le garde d'impersonation.
        return [KernelEvents::REQUEST => ['onKernelRequest', 5]];
    }

    public function onKernelRequest(RequestEvent $event): void
    {
        if (!$event->isMainRequest()) {
            return;
        }
        $user = $this->security->getUser();
        if (!$user instanceof User || !$user->isMustChangePassword() || null !== $user->getImpersonation()) {
            return;
        }
        $request = $event->getRequest();
        $path = $request->getPathInfo();
        if (preg_match('#^/api/(auth/|contexts/|docs)#', $path) || '/api' === $path || \in_array($request->getMethod().' '.$path, self::AUTORISES, true)) {
            return;
        }

        throw new AccessDeniedHttpException('Choisissez votre code personnel avant de continuer.');
    }
}
