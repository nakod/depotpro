<?php

namespace App\State\Processor;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\CashSession;
use App\Enum\CashSessionStatus;
use App\Service\AuditLogger;
use App\Service\SiteContext;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;

/**
 * Validation d'une caisse clôturée par le gérant.
 *
 * @implements ProcessorInterface<CashSession, SessionCaisse>
 */
class CashValidationProcessor implements ProcessorInterface
{
    public function __construct(
        private readonly SiteContext $context,
        private readonly EntityManagerInterface $em,
        private readonly AuditLogger $audit,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): CashSession
    {
        if (CashSessionStatus::CLOSED !== $data->getStatus()) {
            throw new UnprocessableEntityHttpException('Seule une caisse clôturée peut être validée.');
        }
        $data->validate($this->context->utilisateurGere());
        $this->audit->journaliser('cash.validate', null, null, 'cash_session', $data->getId()->toRfc4122(), null, ['discrepancy' => $data->getDiscrepancy()]);
        $this->em->flush();

        return $data;
    }
}
