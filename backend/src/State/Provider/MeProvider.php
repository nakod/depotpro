<?php

namespace App\State\Provider;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProviderInterface;
use App\Entity\User;
use App\Security\UserProvider;
use App\Service\SiteContext;

/**
 * GET /api/me : compte, rôles, dépôt actif, ses dépôts, appareil,
 * mustChangePassword, impersonation en cours.
 *
 * @implements ProviderInterface<User>
 */
class MeProvider implements ProviderInterface
{
    public function __construct(
        private readonly SiteContext $context,
        private readonly UserProvider $userProvider,
    ) {
    }

    public function provide(Operation $operation, array $uriVariables = [], array $context = []): User
    {
        $token = $this->context->requireUser();
        $user = $this->context->utilisateurGere();
        $user->setActiveCompany($token->getActiveCompany(), $token->getCompanyRoles());
        $user->setActiveSite($token->getActiveSite(), $token->getSiteRoles());
        $user->setActiveDevice($token->getDevice());
        $user->setImpersonation($token->getImpersonation());
        $user->setCompanies($this->userProvider->compagniesDe($user));
        $user->setSites($this->userProvider->depotsDe($user));
        // Déverrouillage hors ligne de SA session ; jamais l'empreinte de la cible en impersonation.
        $user->pinDigest = null === $token->getImpersonation() ? $user->getPinHash() : null;

        return $user;
    }
}
