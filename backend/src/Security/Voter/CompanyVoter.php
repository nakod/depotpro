<?php

namespace App\Security\Voter;

use App\Entity\Company;
use App\Entity\User;
use App\Repository\MembershipRepository;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\Security\Core\Authentication\Token\TokenInterface;
use Symfony\Component\Security\Core\Authorization\Voter\Vote;
use Symfony\Component\Security\Core\Authorization\Voter\Voter;

/**
 * COMPANY_VIEW : un membre de la compagnie (rôle de compagnie ou de site) ou le
 * Super-admin. COMPANY_EDIT : le Super-admin ou le propriétaire (OWNER).
 *
 * @extends Voter<string, Company>
 */
class CompanyVoter extends Voter
{
    public function __construct(
        private readonly Security $security,
        private readonly MembershipRepository $memberships,
    ) {
    }

    protected function supports(string $attribute, mixed $subject): bool
    {
        return \in_array($attribute, ['COMPANY_VIEW', 'COMPANY_EDIT'], true) && $subject instanceof Company;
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
        if ('COMPANY_EDIT' === $attribute) {
            return $user->hasCompanyRole() && \in_array('ROLE_OWNER', $user->getCompanyRoles(), true) && $user->getActiveCompany()?->getId()->equals($subject->getId());
        }

        return $user->getActiveCompany()?->getId()->equals($subject->getId());
    }
}
