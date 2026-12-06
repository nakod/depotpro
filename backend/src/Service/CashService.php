<?php

namespace App\Service;

use App\Entity\Payment;
use App\Entity\CashSession;
use App\Entity\User;
use App\Entity\Sale;
use App\Enum\AlertSeverity;
use App\Enum\PaymentMethod;
use App\Enum\PaymentStatus;
use App\Enum\AlertType;
use App\Notification\DailyReportNotification;
use App\Repository\CashSessionRepository;
use App\Service\Payment\PaymentReconciler;
use App\Utils\Base;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\Messenger\MessageBusInterface;
use Symfony\Component\Uid\Uuid;

/**
 * Caisse (maquette caisse.html) : ouverture, attendus par mode calculés à
 * partir des paiements, clôture avec écart. Aucune écriture dans une session
 * fermée (modèle auto-moto CashClosingProcessor).
 */
class CashService
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly SiteContext $context,
        private readonly CashSessionRepository $sessions,
        private readonly AlertService $alertes,
        private readonly PaymentReconciler $reconciler,
        private readonly MessageBusInterface $bus,
    ) {
    }

    public function ouvrir(int $openingFloat, ?Uuid $id = null, ?\DateTimeImmutable $le = null): CashSession
    {
        $user = $this->context->utilisateurGere() ?? throw new UnprocessableEntityHttpException('Utilisateur inconnu.');
        if (null !== $this->sessions->findOuvertePour($user)) {
            throw new UnprocessableEntityHttpException('Vous avez déjà une caisse ouverte : clôturez-la avant d\'en ouvrir une autre.');
        }
        $session = new CashSession($id);
        $session->setOpeningFloat($openingFloat)->setOpenedAt($le ?? new \DateTimeImmutable())->setOccurredAt($le);
        $session->updateExpected($openingFloat, 0, 0, 0, 0);
        $this->em->persist($session);
        $this->em->flush();

        return $session;
    }

    /** Caisse ouverte de l'utilisateur (aucune ouverture automatique). */
    public function findOuverte(?User $user = null): ?CashSession
    {
        $user ??= $this->context->utilisateurGere();

        return null !== $user ? $this->sessions->findOuvertePour($user) : null;
    }

    /** Ancien nom, conservé pour les appels qui exigent une caisse. */
    public function courante(?User $user = null, ?\DateTimeImmutable $le = null): ?CashSession
    {
        return $this->findOuverte($user);
    }

    public function exigerOuverte(CashSession $session): void
    {
        if (!$session->isOuverte()) {
            throw new UnprocessableEntityHttpException('Cette caisse est clôturée : aucune vente ni paiement ne peut y être ajouté.');
        }
    }

    /** Attendus par mode = fond + paiements valides de la session. */
    public function recalculer(CashSession $session): void
    {
        $this->em->flush();
        $rows = $this->em->createQueryBuilder()
            ->select('p.mode AS mode, SUM(p.amount) AS total')
            ->from(Payment::class, 'p')
            ->where('p.cashSession = :s')->setParameter('s', $session->getId(), 'uuid')
            ->andWhere('p.status = :v')->setParameter('v', PaymentStatus::VALID->value)
            ->groupBy('p.mode')
            ->getQuery()->getArrayResult();
        $t = [];
        foreach ($rows as $r) {
            $mode = $r['mode'] instanceof PaymentMethod ? $r['mode']->value : (string) $r['mode'];
            $t[$mode] = (int) $r['total'];
        }
        $session->updateExpected(
            $session->getOpeningFloat() + ($t['cash'] ?? 0),
            $t['mtn_momo'] ?? 0,
            $t['moov_money'] ?? 0,
            $t['bank_transfer'] ?? 0,
            $t['credit'] ?? 0,
        );
    }

    public function close(CashSession $session, int $countedCash, ?string $justification, ?\DateTimeImmutable $le = null): CashSession
    {
        $this->exigerOuverte($session);
        $this->recalculer($session);
        $discrepancy = $countedCash - $session->getExpectedCash();
        // Tout écart s'explique (5 caractères minimum, maquette caisse.html).
        if (0 !== $discrepancy && mb_strlen(trim((string) $justification)) < 5) {
            throw new UnprocessableEntityHttpException(\sprintf('Écart de %s : expliquez l\'écart (5 caractères minimum).', Base::fcfa($discrepancy)));
        }
        $session->close($countedCash, $justification, $this->context->utilisateurGere(), $le);

        if (0 !== $discrepancy) {
            $this->alertes->creer($session->getSite(), AlertType::CASH_DISCREPANCY, abs($discrepancy) > 5000 ? AlertSeverity::CRITICAL : AlertSeverity::WARNING,
                \sprintf('Écart de caisse de %s (%s) pour %s.', Base::fcfa(abs($discrepancy)), $discrepancy < 0 ? 'manquant' : 'excédent', $session->getUser()?->getFullName() ?? 'un vendeur'),
                'cash_session', $session->getId()->toRfc4122());
        }
        $payments = $this->em->getRepository(Payment::class)->findBy(['cashSession' => $session]);
        $this->reconciler->alerterNonRapproches($payments);
        $this->em->flush();

        // Rapport journalier envoyé au propriétaire (maquette caisse.html).
        $this->bus->dispatch(new DailyReportNotification($session->getSite()->getId()->toRfc4122(), ($le ?? new \DateTimeImmutable())->format('Y-m-d')));

        return $session;
    }

    /**
     * Rapport de caisse (GET /api/cash-report?session=) : attendus par
     * mode, ventes, ventes à crédit, emballages, encaissements de créances.
     */
    public function rapport(CashSession $session): array
    {
        if ($session->isOuverte()) {
            $this->recalculer($session);
        }
        $ventes = $this->em->getRepository(Sale::class)->findBy(['cashSession' => $session], ['occurredAt' => 'ASC']);
        $payments = $this->em->getRepository(Payment::class)->findBy(['cashSession' => $session], ['occurredAt' => 'ASC']);
        $credit = [];
        $emb = ['depositsOut' => 0, 'returnedEmpty' => 0, 'depositPaid' => 0, 'cratesOnAccount' => 0];
        $nb = 0;
        $ca = 0;
        foreach ($ventes as $v) {
            if ($v->isCancelled()) {
                continue;
            }
            ++$nb;
            $ca += $v->getTotal();
            $emb['depositsOut'] += $v->getDepositedCrates();
            $emb['returnedEmpty'] += $v->getReturnedEmpty();
            $emb['depositPaid'] += $v->getDepositAmount();
            if ('on_account' === $v->getCrateMode()->value) {
                $emb['cratesOnAccount'] += $v->getMissingCrates();
            }
            foreach ($v->getPayments() as $p) {
                if (PaymentMethod::CREDIT === $p->getMode() && $p->isValid()) {
                    $credit[] = ['sale' => $v->getNumber(), 'customer' => $v->getCustomerName(), 'amount' => $p->getAmount()];
                }
            }
        }
        $creances = [];
        foreach ($payments as $p) {
            if (null === $p->getSale() && $p->isValid()) {
                $creances[] = ['customer' => $p->getCustomer()?->getName(), 'mode' => $p->getMode()->value, 'amount' => $p->getAmount()];
            }
        }

        return [
            'session' => $session->getId()->toRfc4122(),
            'seller' => $session->getUser()?->getFullName(),
            'status' => $session->getStatus()->value,
            'openedAt' => $session->getOpenedAt()->format(\DATE_ATOM),
            'closedAt' => $session->getClosedAt()?->format(\DATE_ATOM),
            'openingFloat' => $session->getOpeningFloat(),
            'expected' => [
                'cash' => $session->getExpectedCash(),
                'mtn_momo' => $session->getExpectedMtn(),
                'moov_money' => $session->getExpectedMoov(),
                'bank_transfer' => $session->getExpectedTransfer(),
                'credit' => $session->getTotalCredit(),
            ],
            'countedCash' => $session->getCountedCash(),
            'discrepancy' => $session->getDiscrepancy(),
            'justification' => $session->getJustification(),
            'salesCount' => $nb,
            'revenue' => $ca,
            'creditSales' => $credit,
            'collectedReceivables' => $creances,
            'crateFlows' => $emb,
            'unmatchedMobilePayments' => \count(array_filter($payments, static fn (Payment $p) => $p->getMode()->isMobileMoney() && $p->isValid() && !$p->isReconciled())),
        ];
    }
}
