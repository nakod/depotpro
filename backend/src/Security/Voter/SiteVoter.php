<?php

namespace App\Security\Voter;

use App\Entity\Site;
use App\Entity\User;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\Security\Core\Authentication\Token\TokenInterface;
use Symfony\Component\Security\Core\Authorization\Voter\Vote;
use Symfony\Component\Security\Core\Authorization\Voter\Voter;

/**
 * SITE_VIEW : membre du dépôt (rôle de site) ou d'une compagnie qui le couvre
 * (OWNER / DIRECTOR), ou Super-admin. SITE_EDIT : gérant du dépôt, rôle de
 * compagnie ou Super-admin.
 *
 * @extends Voter<string, Site>
 */
class SiteVoter extends Voter
{
    public function __construct(private readonly Security $security)
    {
    }

    protected function supports(string $attribute, mixed $subject): bool
    {
        return \in_array($attribute, ['SITE_VIEW', 'SITE_EDIT'], true) && $subject instanceof Site;
    }

    protected function voteOnAttribute(string $attribute, mixed $subject, TokenInterface $token, ?Vote $vote = null): bool
    {
        $user = $token->getUser();
        if (!$user instanceof User) {
            return false;
        }
        if ($user->isSuperAdmin() && null === $user->getImpersonation()) {
            return true;
        }
        $company = $user->getActiveCompany();
        if (null === $company || !$subject->getCompany()?->getId()->equals($company->getId())) {
            return false;
        }

        if ('SITE_VIEW' === $attribute) {
            return $user->hasCompanyRole() || $user->getActiveSite()?->getId()->equals($subject->getId());
        }

        return $user->hasCompanyRole() || ($user->getActiveSite()?->getId()->equals($subject->getId()) && $this->security->isGranted('ROLE_MANAGER'));
    }
}
