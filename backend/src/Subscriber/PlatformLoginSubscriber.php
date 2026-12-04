<?php

namespace App\Subscriber;

use App\Entity\User;
use Symfony\Component\EventDispatcher\EventSubscriberInterface;
use Symfony\Component\HttpFoundation\RequestStack;
use Symfony\Component\Security\Core\Exception\BadCredentialsException;
use Symfony\Component\Security\Http\Event\CheckPassportEvent;

/**
 * Deux portes de connexion sur POST /api/auth/login :
 *  - l'écran des dépôts (PWA /connexion) : comptes métier, code à 4 chiffres ;
 *  - l'écran de l'équipe DépôtPro (PWA /admin/connexion), qui envoie
 *    « platform: true » : UNIQUEMENT les rôles plateforme ROLE_SUPER_ADMIN et
 *    ROLE_IMPERSONATOR (Support), avec un mot de passe.
 * Un compte qui passe par la mauvaise porte est refusé comme un identifiant
 * incorrect. Le contrôle a lieu APRÈS la vérification du secret (priorité
 * négative) : il ne révèle pas l'existence d'un compte.
 */
class PlatformLoginSubscriber implements EventSubscriberInterface
{
    public function __construct(private readonly RequestStack $requestStack)
    {
    }

    public static function getSubscribedEvents(): array
    {
        return [CheckPassportEvent::class => ['onCheckPassport', -64]];
    }

    public function onCheckPassport(CheckPassportEvent $event): void
    {
        $request = $this->requestStack->getCurrentRequest();
        if (null === $request || !str_ends_with($request->getPathInfo(), '/auth/login')) {
            return;
        }
        $user = $event->getPassport()->getUser();
        if (!$user instanceof User) {
            return;
        }

        $body = json_decode((string) $request->getContent(), true);
        $portePlateforme = \is_array($body) && true === ($body['platform'] ?? false);
        // /admin/connexion : uniquement ROLE_SUPER_ADMIN et ROLE_IMPERSONATOR (Support).
        $comptePlateforme = [] !== array_intersect($user->getRolesPlateforme(), User::ROLES_PLATEFORME);
        if ($portePlateforme !== $comptePlateforme) {
            throw new BadCredentialsException('Mauvaise porte de connexion.');
        }
    }
}
