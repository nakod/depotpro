<?php

namespace App\State\Processor;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\Metadata\Post;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Membership;
use App\Entity\User;
use App\Enum\MemberRole;
use App\Repository\MembershipRepository;
use App\Repository\UserRepository;
use App\Service\AuditLogger;
use App\Service\AccessCodeService;
use App\Service\SiteContext;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;

/**
 * Comptes du dépôt : un gérant crée des vendeurs et magasiniers (et des
 * gérants s'il est propriétaire) avec un CODE PROVISOIRE à 4 chiffres ; le
 * compte est rattaché au dépôt actif. Un numéro déjà inscrit (autre dépôt)
 * est simplement rattaché.
 *
 * PATCH avec plainPassword = réinitialisation du code d'un membre (code
 * perdu) : nouveau code provisoire, à remplacer à la connexion suivante.
 * Son propre code se change par PATCH /api/me/password.
 *
 * @implements ProcessorInterface<User, Utilisateur>
 */
class UserProcessor implements ProcessorInterface
{
    use PersistTrait;

    public function __construct(
        private readonly SiteContext $context,
        private readonly AccessCodeService $codes,
        private readonly EntityManagerInterface $em,
        private readonly UserRepository $utilisateurs,
        private readonly MembershipRepository $memberships,
        private readonly AuditLogger $audit,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): User
    {
        if ($operation instanceof Post) {
            $role = MemberRole::tryFrom((string) $data->role) ?? throw new UnprocessableEntityHttpException('Choisissez le rôle (vendeur, magasinier, gérant).');
            if (MemberRole::DIRECTOR === $role) {
                // Rôle de compagnie (tous les sites, site NULL) : nommé par le propriétaire seul.
                if (!$this->context->isGranted('ROLE_OWNER')) {
                    throw new AccessDeniedHttpException('Seul le propriétaire nomme un directeur.');
                }
                $site = null;
                $company = $this->context->requireCompany();
            } else {
                $site = $this->context->getSite() ?? throw new UnprocessableEntityHttpException('Entrez dans un site pour y créer un compte (vendeur, magasinier, gérant).');
                $company = $site->getCompany();
                $autorise = $this->context->isGranted('ROLE_DIRECTOR') ? [MemberRole::MANAGER, MemberRole::SELLER, MemberRole::STOREKEEPER] : [MemberRole::SELLER, MemberRole::STOREKEEPER];
                if (!\in_array($role, $autorise, true)) {
                    throw new AccessDeniedHttpException('Vous ne pouvez pas créer un compte avec ce rôle.');
                }
            }
            $existant = $data->getPhone() ? $this->utilisateurs->findOneBy(['phone' => $data->getPhone()]) : null;
            if (null !== $existant) {
                if ($existant->isPlatform()) {
                    throw new UnprocessableEntityHttpException('Ce numéro appartient à un compte plateforme.');
                }
                if (null === $this->memberships->findOneBy(['user' => $existant, 'company' => $company, 'site' => $site, 'role' => $role])) {
                    $this->em->persist(new Membership($existant, $company, $role, $site));
                }
                $this->audit->journaliser('member.attach', null, $site, 'user', $existant->getId()->toRfc4122(), null, ['role' => $role->value]);
                $this->em->flush();

                return $existant;
            }
            // Code provisoire : celui donné, sinon le code par défaut (2508).
            $this->codes->definirProvisoire($data, $data->getPlainPassword() ?? AccessCodeService::CODE_PROVISOIRE);
            $this->em->persist($data);
            $this->em->persist(new Membership($data, $company, $role, $site));
            $this->audit->journaliser('user.create', null, $site, 'user', $data->getId()->toRfc4122(), null, ['name' => $data->getFullName(), 'role' => $role->value]);
        } else {
            if (null !== ($code = $data->getPlainPassword())) {
                if ($data->getId()->equals($this->context->getUser()?->getId())) {
                    throw new UnprocessableEntityHttpException('Changez votre propre code depuis « Mon compte ».');
                }
                $this->codes->definirProvisoire($data, $code);
            }
            $this->audit->journaliser('user.update', null, null, 'user', $data->getId()->toRfc4122(), null, ['active' => $data->isActive()]);
        }

        return $this->persist->process($data, $operation, $uriVariables, $context);
    }
}
