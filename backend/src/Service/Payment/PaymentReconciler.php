<?php

namespace App\Service\Payment;

use App\Entity\Payment;
use App\Enum\AlertSeverity;
use App\Enum\PaymentMethod;
use App\Enum\PaymentStatus;
use App\Enum\AlertType;
use App\Service\AlertService;
use App\Utils\Base;
use Doctrine\ORM\EntityManagerInterface;

/**
 * Rapprochement des paiements mobiles (modèle mimmo PaymentReconciler) :
 * la référence déclarée en caisse est vérifiée auprès de la passerelle ;
 * réussie et montant cohérent → rapprochée. Non rapprochée à la clôture → alerte.
 */
class PaymentReconciler
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly MobileMoneyGatewayInterface $gateway,
        private readonly AlertService $alertes,
    ) {
    }

    /**
     * @return array{rapproches:int, echoues:int, attente:int}
     */
    public function rapprocherEnAttente(?\DateTimeImmutable $depuis = null): array
    {
        $qb = $this->em->getRepository(Payment::class)->createQueryBuilder('p')
            ->andWhere('p.reconciled = false')
            ->andWhere('p.status = :valid')->setParameter('valid', PaymentStatus::VALID->value)
            ->andWhere('p.mode IN (:modes)')->setParameter('modes', [PaymentMethod::MTN_MOMO->value, PaymentMethod::MOOV_MONEY->value]);
        if (null !== $depuis) {
            $qb->andWhere('p.occurredAt >= :depuis')->setParameter('depuis', $depuis);
        }
        $stats = ['rapproches' => 0, 'echoues' => 0, 'attente' => 0];
        foreach ($qb->getQuery()->getResult() as $payment) {
            ++$stats[$this->reconcile($payment)];
        }
        $this->em->flush();

        return $stats;
    }

    /** @return 'rapproches'|'echoues'|'attente' */
    public function reconcile(Payment $payment): string
    {
        $reference = $payment->getExternalReference();
        if (null === $reference) {
            return 'attente';
        }
        $resultat = $this->gateway->verifier($payment->getMode()->value, $reference);
        if ('reussi' === $resultat['status'] && (null === $resultat['amount'] || $resultat['amount'] === $payment->getAmount())) {
            $payment->reconcile();

            return 'rapproches';
        }

        return 'echoue' === $resultat['status'] ? 'echoues' : 'attente';
    }

    /** À la clôture : alerte pour chaque paiement mobile non rapproché de la session. */
    public function alerterNonRapproches(iterable $payments): void
    {
        foreach ($payments as $payment) {
            if (!$payment->getMode()->isMobileMoney() || !$payment->isValid() || $payment->isReconciled()) {
                continue;
            }
            if ('rapproches' === $this->reconcile($payment)) {
                continue;
            }
            $this->alertes->creer($payment->getSite(), AlertType::UNMATCHED_PAYMENT, AlertSeverity::WARNING,
                \sprintf('Paiement %s de %s non rapproché (réf. %s).', $payment->getMode()->label(), Base::fcfa($payment->getAmount()), $payment->getExternalReference() ?? 'aucune'),
                'payment', $payment->getId()->toRfc4122());
        }
    }
}
