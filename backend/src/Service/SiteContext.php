<?php

namespace App\Service;

use App\Entity\Device;
use App\Entity\Site;
use App\Entity\ImpersonationSession;
use App\Entity\User;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

/**
 * Contexte de la requête : compte, dépôt actif, appareil, impersonation
 * (modèle auto-moto SchoolContext). Les entités rendues sont toujours gérées
 * par l'EntityManager (référence au besoin) : la synchronisation peut vider
 * l'unité de travail après une opération rejetée sans casser les suivantes.
 */
class SiteContext
{
    public function __construct(
        private readonly Security $security,
        private readonly EntityManagerInterface $em,
    ) {
    }

    /** Compte connecté (objet du jeton : rôles et dépôt actif). */
    public function getUser(): ?User
    {
        $user = $this->security->getUser();

        return $user instanceof User ? $user : null;
    }

    public function requireUser(): User
    {
        return $this->getUser() ?? throw new AccessDeniedHttpException('Authentification requise.');
    }

    /** Compte connecté, géré par l'EntityManager (pour les associations). */
    public function utilisateurGere(): ?User
    {
        return $this->gere($this->getUser(), User::class);
    }

    public function getSite(): ?Site
    {
        return $this->gere($this->getUser()?->getActiveSite(), Site::class);
    }

    public function requireDepot(): Site
    {
        return $this->getSite() ?? throw new AccessDeniedHttpException('Aucun dépôt actif : choisissez un dépôt.');
    }

    /** Compagnie active (contexte du jeton). */
    public function getCompany(): ?\App\Entity\Company
    {
        return $this->gere($this->getUser()?->getActiveCompany(), \App\Entity\Company::class);
    }

    public function requireCompany(): \App\Entity\Company
    {
        return $this->getCompany() ?? throw new AccessDeniedHttpException('Aucune compagnie active.');
    }

    public function getDevice(): ?Device
    {
        return $this->gere($this->getUser()?->getDevice(), Device::class);
    }

    public function getImpersonation(): ?ImpersonationSession
    {
        return $this->getUser()?->getImpersonation();
    }

    public function isGranted(string $attribute, mixed $subject = null): bool
    {
        return $this->security->isGranted($attribute, $subject);
    }

    /** Gérant ou plus (propriétaire) dans le dépôt actif. */
    public function isManager(): bool
    {
        return $this->security->isGranted('ROLE_MANAGER');
    }

    /**
     * @template T of object
     *
     * @param T|null          $entity
     * @param class-string<T> $class
     *
     * @return T|null
     */
    private function gere(?object $entity, string $class): ?object
    {
        if (null === $entity || $this->em->contains($entity)) {
            return $entity;
        }

        return $this->em->getReference($class, $entity->getId());
    }
}
