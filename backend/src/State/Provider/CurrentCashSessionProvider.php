<?php

namespace App\State\Provider;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProviderInterface;
use App\Entity\CashSession;
use App\Repository\CashSessionRepository;
use App\Service\CashService;
use App\Service\SiteContext;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/**
 * GET /api/cash_sessions/current : la caisse ouverte du vendeur connecté.
 *
 * @implements ProviderInterface<CashSession>
 */
class CurrentCashSessionProvider implements ProviderInterface
{
    public function __construct(
        private readonly SiteContext $context,
        private readonly CashSessionRepository $sessions,
        private readonly CashService $caisse,
    ) {
    }

    public function provide(Operation $operation, array $uriVariables = [], array $context = []): CashSession
    {
        $session = $this->sessions->findOuvertePour($this->context->utilisateurGere());
        if (null === $session) {
            throw new NotFoundHttpException('Aucune caisse ouverte.');
        }
        $this->caisse->recalculer($session);

        return $session;
    }
}
