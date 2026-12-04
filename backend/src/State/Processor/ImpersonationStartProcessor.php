<?php

namespace App\State\Processor;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Dto\ImpersonationInput;
use App\Entity\ImpersonationSession;
use App\Repository\SupportAssignmentRepository;
use App\Repository\UserRepository;
use App\Security\UserProvider;
use App\Service\AuditLogger;
use App\Service\SiteContext;
use Doctrine\ORM\EntityManagerInterface;
use Lexik\Bundle\JWTAuthenticationBundle\Services\JWTTokenManagerInterface;
use Symfony\Component\HttpFoundation\RequestStack;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\Uid\Uuid;

/**
 * « Se connecter en tant que » (modèle qoutur ImpersonationController::login) :
 * contrôles, session tracée, JWT de 30 minutes émis au nom de la cible avec
 * les claims impersonator et imp_session, SANS jeton de rafraîchissement.
 * La vraie session de la cible n'est pas évincée.
 *
 * @implements ProcessorInterface<ImpersonationInput, SessionImpersonation>
 */
class ImpersonationStartProcessor implements ProcessorInterface
{
    public function __construct(
        private readonly SiteContext $context,
        private readonly UserRepository $utilisateurs,
        private readonly SupportAssignmentRepository $supportDepots,
        private readonly UserProvider $userProvider,
        private readonly JWTTokenManagerInterface $jwt,
        private readonly EntityManagerInterface $em,
        private readonly AuditLogger $audit,
        private readonly RequestStack $requestStack,
        private readonly int $impersonationTtl,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): ImpersonationSession
    {
        $moi = $this->context->requireUser();
        if (null !== $moi->getImpersonation()) {
            throw new AccessDeniedHttpException("Impossible d'ouvrir une impersonation depuis une impersonation.");
        }
        $target = $this->utilisateurs->find(Uuid::fromString((string) $data->target));
        if (null === $target || !$target->isActive()) {
            throw new UnprocessableEntityHttpException('Utilisateur introuvable ou désactivé.');
        }
        if ($target->isPlatform()) {
            throw new AccessDeniedHttpException('Un compte plateforme (Super-admin, Support) ne peut pas être impersonné.');
        }
        if ($data->entry && !$moi->isSuperAdmin()) {
            throw new AccessDeniedHttpException('Seul un Super-admin peut ouvrir une session en écriture.');
        }
        $depotId = null !== $data->site ? Uuid::fromString($data->site) : null;
        if (!$this->userProvider->activerContexte($target, null, $depotId)) {
            throw new UnprocessableEntityHttpException("Cet utilisateur n'a aucun dépôt actif.");
        }
        $site = $target->getActiveSite();
        if (null === $site) {
            throw new UnprocessableEntityHttpException("Cet utilisateur n'a aucun dépôt actif.");
        }
        if (!$moi->isSuperAdmin() && !\in_array($site->getId()->toRfc4122(), $this->supportDepots->depotIdsPour($moi), true)) {
            throw new AccessDeniedHttpException('Ce dépôt ne vous est pas confié.');
        }

        $roles = $target->getSiteRoles();
        $session = new ImpersonationSession($this->em->getReference(\App\Entity\User::class, $moi->getId()), $target, implode(',', $roles), $this->em->getReference(\App\Entity\Site::class, $site->getId()),
            trim((string) $data->reason), $data->entry, $this->impersonationTtl);
        $request = $this->requestStack->getMainRequest();
        $session->setIp($request?->getClientIp())->setUserAgent($request?->headers->get('User-Agent'));
        $this->em->persist($session);

        $session->token = $this->jwt->createFromPayload($target, [
            'company' => $target->getActiveCompany()?->getId()->toRfc4122(),
            'site' => $site->getId()->toRfc4122(),
            'roles' => $target->getRoles(),
            'impersonator' => $moi->getUserIdentifier(),
            'imp_session' => $session->getId()->toRfc4122(),
            'exp' => $session->getExpiresAt()->getTimestamp(),
        ]);

        $this->audit->journaliser('impersonation.start', $target, $site, 'session_impersonation', $session->getId()->toRfc4122(), null, [
            'impersonator' => $moi->getFullName(), 'target' => $target->getFullName(), 'reason' => $session->getReason(), 'entry' => $data->entry,
        ])->setImpersonator($moi->getId(), $moi->getFullName());
        $this->em->flush();

        return $session;
    }
}
