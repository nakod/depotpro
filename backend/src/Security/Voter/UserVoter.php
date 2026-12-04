<?php

namespace App\Security\Voter;

use App\Entity\Membership;
use App\Entity\User;
use App\Repository\MembershipRepository;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\Security\Core\Authentication\Token\TokenInterface;
use Symfony\Component\Security\Core\Authorization\Voter\Vote;
use Symfony\Component\Security\Core\Authorization\Voter\Voter;

/**
 * USER_VIEW / USER_EDIT sur un compte, MEMBERSHIP_EDIT sur un rattachement :
 *  - chacun voit et modifie son propre compte ;
 *  - un gérant gère les membres de son site, sauf les rôles de compagnie ;
 *  - un directeur / propriétaire gère tous les membres de sa compagnie
 *    (seul l'OWNER gère les rôles de compagnie) ;
 *  - le Super-admin gère tout (hors impersonation).
 *
 * @extends Voter<string, User|Membership>
 */
class UserVoter extends Voter
{
    public function __construct(
        private readonly Security $security,
        private readonly MembershipRepository $memberships,
    ) {
    }

    protected function supports(string $attribute, mixed $subject): bool
    {
        return (\in_array($attribute, ['USER_VIEW', 'USER_EDIT'], true) && $subject instanceof User)
            || ('MEMBERSHIP_EDIT' === $attribute && $subject instanceof Membership);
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

        if ($subject instanceof Membership) {
            return $this->peutGerer($user, $subject->getUser(), $subject);
        }

        if ($subject->getId()->equals($user->getId())) {
            return true;
        }

        return $this->peutGerer($user, $subject, null);
    }

    private function peutGerer(User $user, ?User $target, ?Membership $membership): bool
    {
        $company = $user->getActiveCompany();
        if (null === $company || null === $target || !$this->security->isGranted('ROLE_MANAGER')) {
            return false;
        }
        $rattachements = null !== $membership ? [$membership] : $this->memberships->findBy(['user' => $target, 'company' => $company]);
        if ([] === $rattachements) {
            return false;
        }
        foreach ($rattachements as $m) {
            if (!$m->getCompany()->getId()->equals($company->getId())) {
                return false;
            }
            if ($m->getRole()->isCompanyRole()) {
                // OWNER / DIRECTOR : seul l'OWNER de la compagnie les gère.
                if (!$user->hasCompanyRole() || !\in_array('ROLE_OWNER', $user->getCompanyRoles(), true)) {
                    return false;
                }
                continue;
            }
            // Rôle de site : le gérant ne gère que son site ; l'OWNER / DIRECTOR tous.
            if (!$user->hasCompanyRole()) {
                $site = $user->getActiveSite();
                if (null === $site || null === $m->getSite() || !$m->getSite()->getId()->equals($site->getId())) {
                    return false;
                }
            }
        }

        return true;
    }
}
