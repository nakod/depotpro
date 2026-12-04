<?php

namespace App\Security\Voter;

use App\Entity\CashSession;
use App\Entity\User;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\Security\Core\Authentication\Token\TokenInterface;
use Symfony\Component\Security\Core\Authorization\Voter\Vote;
use Symfony\Component\Security\Core\Authorization\Voter\Voter;

/**
 * CASH_CLOSE : le vendeur clôture SA caisse ; le gérant toutes celles du dépôt.
 *
 * @extends Voter<string, SessionCaisse>
 */
class CashVoter extends Voter
{
    public function __construct(private readonly Security $security)
    {
    }

    protected function supports(string $attribute, mixed $subject): bool
    {
        return 'CASH_CLOSE' === $attribute && $subject instanceof CashSession;
    }

    protected function voteOnAttribute(string $attribute, mixed $subject, TokenInterface $token, ?Vote $vote = null): bool
    {
        $user = $token->getUser();
        if (!$user instanceof User) {
            return false;
        }
        if ($this->security->isGranted('ROLE_MANAGER')) {
            return true;
        }

        return $this->security->isGranted('ROLE_SELLER') && $subject->getUser()?->getId()->equals($user->getId());
    }
}
