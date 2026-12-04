<?php

namespace App\Security\Voter;

use App\Entity\Product;
use App\Entity\User;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\Security\Core\Authentication\Token\TokenInterface;
use Symfony\Component\Security\Core\Authorization\Voter\Vote;
use Symfony\Component\Security\Core\Authorization\Voter\Voter;

/**
 * PRODUCT_EDIT : un produit commun (catalogue plateforme) n'est modifiable que
 * par le Super-admin ; un produit de compagnie par un gérant / directeur /
 * propriétaire de cette compagnie.
 *
 * @extends Voter<string, Product>
 */
class ProductVoter extends Voter
{
    public function __construct(private readonly Security $security)
    {
    }

    protected function supports(string $attribute, mixed $subject): bool
    {
        return 'PRODUCT_EDIT' === $attribute && $subject instanceof Product;
    }

    protected function voteOnAttribute(string $attribute, mixed $subject, TokenInterface $token, ?Vote $vote = null): bool
    {
        $user = $token->getUser();
        if (!$user instanceof User) {
            return false;
        }
        if ($subject->isShared()) {
            return $user->isSuperAdmin() && null === $user->getImpersonation();
        }

        return $this->security->isGranted('ROLE_MANAGER')
            && null !== $user->getActiveCompany()
            && $user->getActiveCompany()->getId()->equals($subject->getCompany()?->getId());
    }
}
