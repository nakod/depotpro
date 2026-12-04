<?php

namespace App\Security;

use App\Entity\Membership;
use App\Entity\Site;
use App\Entity\User;
use App\Enum\MemberRole;
use App\Repository\DeviceRepository;
use App\Repository\MembershipRepository;
use App\Repository\ImpersonationSessionRepository;
use App\Repository\SiteRepository;
use App\Repository\UserRepository;
use Lexik\Bundle\JWTAuthenticationBundle\Security\User\PayloadAwareUserProviderInterface;
use Symfony\Component\Security\Core\Exception\CustomUserMessageAuthenticationException;
use Symfony\Component\Security\Core\Exception\UnsupportedUserException;
use Symfony\Component\Security\Core\Exception\UserNotFoundException;
use Symfony\Component\Security\Core\User\UserInterface;
use Symfony\Component\Uid\Uuid;

/**
 * Charge le compte par téléphone ou email (modèle auto-moto), puis, depuis le
 * jeton : la compagnie et le site actifs, leurs rôles, l'appareil (refusé s'il
 * est désactivé) et la session d'impersonation (refusée si terminée ou
 * expirée). Un rattachement retiré prend effet à la requête suivante.
 *
 * @implements PayloadAwareUserProviderInterface<User>
 */
class UserProvider implements PayloadAwareUserProviderInterface
{
    public function __construct(
        private readonly UserRepository $utilisateurs,
        private readonly MembershipRepository $memberships,
        private readonly DeviceRepository $appareils,
        private readonly ImpersonationSessionRepository $impersonations,
        private readonly SiteRepository $sites,
    ) {
    }

    public function loadUserByIdentifier(string $identifier): UserInterface
    {
        $user = $this->utilisateurs->findOneByIdentifiant($identifier);
        if (null === $user || !$user->isActive()) {
            $e = new UserNotFoundException();
            $e->setUserIdentifier($identifier);

            throw $e;
        }

        return $user;
    }

    public function loadUserByIdentifierAndPayload(string $identifier, array $payload): UserInterface
    {
        /** @var User $user */
        $user = $this->loadUserByIdentifier($identifier);

        $companyId = $this->uuid($payload['company'] ?? null);
        $siteId = $this->uuid($payload['site'] ?? null);
        if (null !== $companyId || null !== $siteId) {
            if (!$this->activerContexte($user, $companyId, $siteId)) {
                throw new CustomUserMessageAuthenticationException("Vous n'avez plus accès à cette compagnie ou à ce dépôt.");
            }
        }

        $deviceId = $this->uuid($payload['device'] ?? null);
        if (null !== $deviceId) {
            $device = $this->appareils->find($deviceId);
            if (null !== $device && !$device->isActive()) {
                throw new CustomUserMessageAuthenticationException('Cet appareil a été désactivé.');
            }
            $user->setActiveDevice($device);
        }

        $impId = $this->uuid($payload['imp_session'] ?? null);
        if (null !== $impId) {
            $session = $this->impersonations->find($impId);
            if (null === $session || !$session->isActive() || !$session->getTargetId()->equals($user->getId())) {
                throw new CustomUserMessageAuthenticationException("La session d'assistance est terminée.");
            }
            $user->setImpersonation($session);
        }

        return $user;
    }

    /**
     * Rend actifs la compagnie et le site si le compte y a un rattachement
     * (sinon le rôle le plus fort). Un OWNER / DIRECTOR arrive sur « tous les
     * sites » (site NULL) ; les rôles de site sur leur site.
     */
    public function activerContexte(User $user, ?Uuid $companyId = null, ?Uuid $siteId = null): bool
    {
        $memberships = $this->memberships->findActifsPour($user);
        if ([] === $memberships) {
            return false;
        }

        $company = null;
        if (null !== $companyId) {
            foreach ($memberships as $m) {
                if ($m->getCompany()->getId()->equals($companyId)) {
                    $company = $m->getCompany();
                    break;
                }
            }
            if (null === $company) {
                return false;
            }
        } elseif (null !== $siteId) {
            $site = $this->sites->find($siteId);
            if (null === $site || !$site->isActive()) {
                return false;
            }
            $company = $site->getCompany();
            $found = false;
            foreach ($memberships as $m) {
                if ($m->getCompany()->getId()->equals($company->getId())) {
                    $found = true;
                    break;
                }
            }
            if (!$found) {
                return false;
            }
        } else {
            $company = $memberships[0]->getCompany();
        }

        $companyRoles = [];
        $siteMembers = [];
        foreach ($memberships as $m) {
            if (!$m->getCompany()->getId()->equals($company->getId())) {
                continue;
            }
            if ($m->getRole()->isCompanyRole()) {
                $companyRoles[$m->getRole()->value] = $m->getRole();
            } else {
                $siteMembers[$m->getSite()?->getId()->toRfc4122() ?? ''] = $m;
            }
        }

        $site = null;
        if (null !== $siteId) {
            if ([] !== $companyRoles) {
                $site = $this->sites->find($siteId);
            } else {
                $site = ($siteMembers[$siteId->toRfc4122()] ?? null)?->getSite();
            }
            if (null === $site || !$site->getCompany()->getId()->equals($company->getId()) || !$site->isActive()) {
                return false;
            }
        } elseif ([] === $companyRoles) {
            $roles = array_values($siteMembers);
            if ([] === $roles) {
                return false;
            }
            usort($roles, static fn (Membership $a, Membership $b) => $b->getRole()->poids() <=> $a->getRole()->poids());
            $site = $roles[0]->getSite();
        }

        $siteRoles = [];
        if (null !== $site) {
            foreach ($siteMembers as $m) {
                if ($m->getSite()?->getId()?->equals($site->getId())) {
                    $siteRoles[$m->getRole()->value] = $m->getRole();
                }
            }
        }

        $user->setActiveCompany($company, array_map(static fn (MemberRole $r) => $r->securityRole(), array_values($companyRoles)));
        $user->setActiveSite($site, array_map(static fn (MemberRole $r) => $r->securityRole(), array_values($siteRoles)));

        return true;
    }

    /**
     * Dépôts du compte avec son rôle principal dans chacun (GET /me). Pour un
     * rôle de compagnie (OWNER / DIRECTOR), tous les sites de la compagnie.
     */
    public function depotsDe(User $user): array
    {
        $out = [];
        foreach ($this->memberships->findActifsPour($user) as $m) {
            if (null !== $m->getSite()) {
                $this->ajouterDepot($out, $m->getSite(), $m->getRole());

                continue;
            }
            foreach ($this->sites->findBy(['company' => $m->getCompany()]) as $site) {
                $this->ajouterDepot($out, $site, $m->getRole());
            }
        }

        return array_values($out);
    }

    /** @param array<string, array{id:string, name:string, city:?string, company:?string, role:string}> $out */
    private function ajouterDepot(array &$out, Site $site, MemberRole $role): void
    {
        $id = $site->getId()->toRfc4122();
        $out[$id] ??= ['id' => $id, 'name' => $site->getName(), 'city' => $site->getCity(), 'company' => $site->getCompany()?->getId()->toRfc4122(), 'role' => $role->value];
        $out[$id]['role'] = MemberRole::tryFrom($out[$id]['role'])?->poids() >= $role->poids() ? $out[$id]['role'] : $role->value;
    }

    /** Compagnies du compte avec son rôle principal dans chacune (GET /me). */
    public function compagniesDe(User $user): array
    {
        return $this->memberships->compagniesDe($user);
    }

    public function refreshUser(UserInterface $user): UserInterface
    {
        if (!$user instanceof User) {
            throw new UnsupportedUserException(\sprintf('Classe %s non prise en charge.', $user::class));
        }

        return $user;
    }

    public function supportsClass(string $class): bool
    {
        return User::class === $class || is_subclass_of($class, User::class);
    }

    private function uuid(mixed $value): ?Uuid
    {
        return \is_string($value) && Uuid::isValid($value) ? Uuid::fromString($value) : null;
    }
}
