<?php

namespace App\Service;

use App\Entity\Alert;
use App\Entity\Customer;
use App\Entity\Site;
use App\Entity\SaleLine;
use App\Entity\StockMovement;
use App\Entity\Payment;
use App\Entity\CashSession;
use App\Entity\SiteProduct;
use App\Entity\Sale;
use App\Entity\PurchaseReceipt;
use App\Entity\StockCount;
use App\Entity\SupplierLedgerEntry;
use App\Enum\ReceiptStatus;
use App\Enum\StockCountStatus;
use App\Enum\CashSessionStatus;
use App\Enum\PaymentStatus;
use App\Enum\SaleStatus;
use App\Enum\StockMovementType;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\QueryBuilder;

/**
 * Chiffres du tableau de bord (maquette index.html) et des rapports
 * (rapports.html). Les marges utilisent les prix FIGÉS des lignes de vente.
 * Les requêtes portent explicitement sur la liste des dépôts demandés
 * (vue consolidée du propriétaire) : le filtre de dépôt est levé le temps du calcul.
 */
class ReportService
{
    public function __construct(
        private readonly EntityManagerInterface $em,
    ) {
    }

    /**
     * @param Site[] $depots
     */
    public function tableauDeBord(array $sites, \DateTimeImmutable $jour): array
    {
        return $this->sansFiltre(function () use ($sites, $jour) {
            $debut = $jour->setTime(0, 0);
            $fin = $debut->modify('+1 day');
            $jourVentes = $this->totauxVentes($sites, $debut, $fin);

            $evolution = [];
            for ($i = 6; $i >= 0; --$i) {
                $d = $debut->modify("-$i days");
                $evolution[] = ['date' => $d->format('Y-m-d'), 'revenue' => $this->totauxVentes($sites, $d, $d->modify('+1 day'))['revenue']];
            }

            $stock = $this->qb(SiteProduct::class, 's', $sites)
                ->select('COALESCE(SUM(s.fullCrates),0) AS fullCrates, COALESCE(SUM(s.emptyCrates),0) AS emptyCrates')
                ->getQuery()->getSingleResult();
            $clients = $this->em->createQueryBuilder()->from(Customer::class, 'c')
                ->select('COALESCE(SUM(CASE WHEN c.moneyBalance > 0 THEN c.moneyBalance ELSE 0 END),0) AS receivables, COALESCE(SUM(CASE WHEN c.crateBalance > 0 THEN c.crateBalance ELSE 0 END),0) AS crates, SUM(CASE WHEN c.moneyBalance > c.creditLimit THEN 1 ELSE 0 END) AS overLimit')
                ->andWhere('c.company = :company')->setParameter('company', $sites[0]->getCompany()?->getId(), 'uuid')
                ->andWhere('c.deletedAt IS NULL')
                ->getQuery()->getSingleResult();

            $alertes = $this->qb(Alert::class, 'a', $sites)
                ->andWhere('a.occurredAt >= :debut')->setParameter('debut', $debut)
                ->andWhere('a.occurredAt < :fin')->setParameter('fin', $fin)
                ->orderBy('a.occurredAt', 'DESC')->setMaxResults(20)
                ->getQuery()->getResult();

            $dernieres = $this->qb(Sale::class, 'v', $sites)
                ->andWhere('v.status = :valid')->setParameter('valid', SaleStatus::VALID->value)
                ->orderBy('v.occurredAt', 'DESC')->setMaxResults(6)
                ->getQuery()->getResult();

            $niveaux = [];
            foreach ($this->qb(SiteProduct::class, 's', $sites)->addSelect('p')->join('s.product', 'p')->getQuery()->getResult() as $s) {
                /* @var SiteProduct $s */
                $niveaux[] = [
                    'product' => $s->getName(),
                    'format' => $s->getFormat(),
                    'color' => $s->getProduct()?->getColor(),
                    'textColor' => $s->getProduct()?->getTextColor(),
                    'abbreviation' => $s->getProduct()?->getAbbreviation(),
                    'site' => \count($sites) > 1 ? $s->getSite()?->getName() : null,
                    'fullCrates' => $s->getFullCrates(),
                    'threshold' => $s->getAlertThreshold(),
                    'status' => $s->getStatus(),
                    'ratio' => $s->getAlertThreshold() > 0 ? $s->getFullCrates() / $s->getAlertThreshold() : 99,
                ];
            }
            usort($niveaux, static fn ($a, $b) => $a['ratio'] <=> $b['ratio']);

            return [
                'date' => $debut->format('Y-m-d'),
                'stockValue' => (int) $this->qb(SiteProduct::class, 's', $sites)->select('COALESCE(SUM(s.fullCrates * s.purchasePrice),0)')->getQuery()->getSingleScalarResult(),
                'supplierDebt' => (int) $this->em->createQueryBuilder()->from(SupplierLedgerEntry::class, 'e')->select('COALESCE(SUM(e.amount),0)')
                    ->andWhere('e.site IN (:sites)')->setParameter('sites', $this->ids($sites))->getQuery()->getSingleScalarResult(),
                'toHandle' => $this->aTraiter($sites, $niveaux),
                'sites' => array_map(static fn (Site $d) => ['id' => $d->getId()->toRfc4122(), 'name' => $d->getName()], $sites),
                'bySite' => \count($sites) > 1 ? $this->parSite($sites, $debut, $fin) : [],
                'todaySales' => $jourVentes,
                'todayPaymentMethods' => $this->modes($sites, $debut, $fin),
                'outsideCash' => $this->horsCaisse($sites, $debut, $fin),
                'last7Days' => $evolution,
                'totalFullCrates' => (int) $stock['fullCrates'],
                'emptyAtSite' => (int) $stock['emptyCrates'],
                'emptyAtCustomers' => (int) $clients['crates'],
                'receivables' => (int) $clients['receivables'],
                'customersOverLimit' => (int) $clients['overLimit'],
                'todayAlerts' => array_map(static fn (Alert $a) => [
                    'id' => $a->getId()->toRfc4122(), 'type' => $a->getType()->value, 'typeLabel' => $a->getTypeLabel(),
                    'severity' => $a->getSeverity()->value, 'message' => $a->getMessage(), 'occurredAt' => $a->getOccurredAt()->format(\DATE_ATOM), 'read' => null !== $a->getReadAt(),
                ], $alertes),
                'latestSales' => array_map(static fn (Sale $v) => [
                    'id' => $v->getId()->toRfc4122(), 'number' => $v->getNumber(), 'time' => $v->getOccurredAt()?->format('H:i'),
                    'customer' => $v->getCustomerName(), 'items' => $v->getItems(), 'total' => $v->getTotal(),
                    'paymentMethod' => $v->getPaymentMethod(), 'seller' => $v->getSellerName(),
                ], $dernieres),
                'stockLevels' => \array_slice(array_map(static function ($n) {
                    unset($n['ratio']);

                    return $n;
                }, $niveaux), 0, 5),
            ];
        });
    }

    /**
     * Rapport des ventes sur une période (semaine, mois, trimestre).
     *
     * @param Site[] $depots
     */
    public function ventes(array $sites, string $periode, ?\DateTimeImmutable $fin = null): array
    {
        // Lot 10 (maquette rapports.html) : aujourd'hui, 7 derniers jours, ce mois.
        $fin = ($fin ?? new \DateTimeImmutable('tomorrow'))->setTime(0, 0);
        $debut = match ($periode) {
            'day' => $fin->modify('-1 day'),
            'month' => $fin->modify('-1 day')->modify('first day of this month'),
            'quarter' => $fin->modify('-90 days'),
            default => $fin->modify('-7 days'),
        };

        return $this->sansFiltre(function () use ($sites, $periode, $debut, $fin) {
            $totaux = $this->totauxVentes($sites, $debut, $fin);
            $margin = (int) $this->lines($sites, $debut, $fin)
                ->select('COALESCE(SUM(l.quantity * (l.unitPrice - l.unitPurchasePrice)),0)')
                ->getQuery()->getSingleScalarResult();

            $parProduit = [];
            foreach ($this->lines($sites, $debut, $fin)
                ->select('p.name AS product, p.format AS format, SUM(l.quantity) AS crates, SUM(l.quantity * l.unitPrice) AS revenue, SUM(l.quantity * (l.unitPrice - l.unitPurchasePrice)) AS margin')
                ->join('l.siteProduct', 'sp')->join('sp.product', 'p')->groupBy('p.id, p.name, p.format')->orderBy('revenue', 'DESC')
                ->getQuery()->getArrayResult() as $r) {
                $parProduit[] = ['product' => $r['product'], 'format' => $r['format'], 'crates' => (int) $r['crates'], 'revenue' => (int) $r['revenue'], 'margin' => (int) $r['margin']];
            }

            $vendeurs = [];
            foreach ($this->ventesQb($sites, $debut, $fin)
                ->select("CONCAT(COALESCE(u.firstName, ''), ' ', u.name) AS seller, COUNT(v.id) AS sales, SUM(v.total) AS revenue")
                ->join('v.user', 'u')->groupBy('u.id, u.firstName, u.name')->orderBy('revenue', 'DESC')
                ->getQuery()->getArrayResult() as $r) {
                $vendeurs[] = ['seller' => trim($r['seller']), 'sales' => (int) $r['sales'], 'revenue' => (int) $r['revenue']];
            }

            $emb = $this->ventesQb($sites, $debut, $fin)
                ->select("COALESCE(SUM(v.depositedCrates),0) AS issued, COALESCE(SUM(v.returnedEmpty),0) AS returned, COALESCE(SUM(v.depositAmount),0) AS deposit, COALESCE(SUM(CASE WHEN v.crateMode = 'on_account' AND v.depositedCrates > v.returnedEmpty THEN v.depositedCrates - v.returnedEmpty ELSE 0 END),0) AS onAccount")
                ->getQuery()->getSingleResult();

            $pertes = [];
            $valeurPertes = 0;
            foreach ($this->qb(StockMovement::class, 'm', $sites)->addSelect('sp')->join('m.siteProduct', 'sp')->join('sp.product', 'p')
                ->andWhere('m.type IN (:types)')->setParameter('types', [StockMovementType::BREAKAGE->value, StockMovementType::STOCK_COUNT->value])
                ->andWhere('m.occurredAt >= :debut AND m.occurredAt < :fin')->setParameter('debut', $debut)->setParameter('fin', $fin)
                ->andWhere('m.deltaFull < 0 OR m.deltaEmpty < 0')
                ->orderBy('m.occurredAt', 'DESC')->getQuery()->getResult() as $m) {
                /** @var StockMovement $m */
                $fiche = $m->getSiteProduct();
                $pa = $fiche?->getPurchasePrice() ?? 0;
                $value = min(0, $m->getDeltaFull()) * $pa + min(0, $m->getDeltaEmpty()) * $m->getSite()->getCrateDeposit();
                $valeurPertes += -$value;
                // Écart d'inventaire : numéro, motif et validateur (maquette « Pertes et écarts d'inventaire »).
                $inventaire = null;
                $motif = null;
                if (StockMovementType::STOCK_COUNT === $m->getType() && null !== $m->getSourceId()) {
                    $inventaire = $this->em->find(StockCount::class, $m->getSourceId());
                    foreach ($inventaire?->getLines() ?? [] as $ligne) {
                        if ($ligne->getSiteProduct() === $fiche) {
                            $motif = $ligne->getReason()?->label();
                        }
                    }
                }
                $pertes[] = [
                    'date' => $m->getOccurredAt()?->format(\DATE_ATOM), 'type' => $m->getType()->value, 'product' => $m->getSiteProduct()?->getName(),
                    'format' => $fiche?->getFormat(),
                    'fullCrates' => $m->getDeltaFull(), 'emptyCrates' => $m->getDeltaEmpty(), 'value' => -$value, 'label' => $m->getLabel(),
                    'user' => $m->getUser()?->getFullName(),
                    'stockCount' => $inventaire?->getNumber(), 'reason' => $motif, 'validatedBy' => $inventaire?->getValidatedByName(),
                ];
            }

            $evolution = [];
            for ($d = $debut; $d < $fin; $d = $d->modify('+1 day')) {
                $evolution[] = ['date' => $d->format('Y-m-d'), 'revenue' => $this->totauxVentes($sites, $d, $d->modify('+1 day'))['revenue']];
            }

            // Graphique : par heure (aujourd'hui), par jour (7 jours), par semaine (mois).
            $graphique = [];
            if ('day' === $periode) {
                // Tranches de 2 h de 6 h à minuit ; la première reprend aussi la nuit.
                for ($h = 6; $h < 24; $h += 2) {
                    $a = 6 === $h ? $debut : $debut->setTime($h, 0);
                    $graphique[] = ['label' => $h.'h', 'revenue' => $this->totauxVentes($sites, $a, $debut->setTime($h, 0)->modify('+2 hours'))['revenue']];
                }
            } elseif ('month' === $periode || 'quarter' === $periode) {
                for ($a = $debut, $n = 1; $a < $fin; $a = $a->modify('+7 days'), ++$n) {
                    $b = min($fin, $a->modify('+7 days'));
                    $graphique[] = ['label' => 'Sem. '.$n, 'revenue' => $this->totauxVentes($sites, $a, $b)['revenue']];
                }
            } else {
                foreach ($evolution as $e) {
                    $graphique[] = ['label' => $e['date'], 'revenue' => $e['revenue']];
                }
            }
            $creances = (int) $this->em->createQueryBuilder()->from(Customer::class, 'c')
                ->select('COALESCE(SUM(CASE WHEN c.moneyBalance > 0 THEN c.moneyBalance ELSE 0 END),0)')
                ->andWhere('c.company = :company')->setParameter('company', $sites[0]->getCompany()?->getId(), 'uuid')
                ->andWhere('c.deletedAt IS NULL')->getQuery()->getSingleScalarResult();

            return [
                'period' => $periode,
                'from' => $debut->format('Y-m-d'),
                'to' => $fin->modify('-1 day')->format('Y-m-d'),
                'sites' => array_map(static fn (Site $d) => ['id' => $d->getId()->toRfc4122(), 'name' => $d->getName()], $sites),
                'revenue' => $totaux['revenue'],
                'margin' => $margin,
                'marginRate' => $totaux['revenue'] > 0 ? round($margin * 100 / max(1, $totaux['revenue'] - (int) $emb['deposit']), 1) : 0,
                'salesCount' => $totaux['saleCount'],
                'crates' => $totaux['crates'],
                'averageBasket' => $totaux['saleCount'] > 0 ? intdiv($totaux['revenue'], $totaux['saleCount']) : 0,
                'paymentMethods' => $this->modes($sites, $debut, $fin),
                'salesByProduct' => $parProduit,
                'crateFlows' => ['issued' => (int) $emb['issued'], 'returned' => (int) $emb['returned'], 'depositPaid' => (int) $emb['deposit'], 'onAccount' => (int) $emb['onAccount']],
                'sellers' => $vendeurs,
                'losses' => ['value' => $valeurPertes, 'daily' => $pertes, 'stockCountLines' => \count(array_filter($pertes, static fn ($p) => null !== $p['stockCount']))],
                'trend' => $evolution,
                'chart' => $graphique,
                'receivables' => $creances,
            ];
        });
    }

    /** Résumé d'une journée (rapport journalier WhatsApp). */
    public function resumeJour(Site $site, \DateTimeImmutable $jour): array
    {
        return $this->sansFiltre(function () use ($site, $jour) {
            $debut = $jour->setTime(0, 0);
            $fin = $debut->modify('+1 day');
            $t = $this->totauxVentes([$site], $debut, $fin);
            $discrepancy = (int) $this->qb(CashSession::class, 's', [$site])
                ->select('COALESCE(SUM(s.discrepancy),0)')
                ->andWhere('s.closedAt >= :debut AND s.closedAt < :fin')->setParameter('debut', $debut)->setParameter('fin', $fin)
                ->getQuery()->getSingleScalarResult();
            $stock = $this->qb(SiteProduct::class, 's', [$site])->select('COALESCE(SUM(s.emptyCrates),0)')->getQuery()->getSingleScalarResult();
            $clients = $this->em->createQueryBuilder()->from(Customer::class, 'c')->select('COALESCE(SUM(CASE WHEN c.crateBalance > 0 THEN c.crateBalance ELSE 0 END),0)')
                ->andWhere('c.company = :company')->setParameter('company', $site->getCompany()?->getId(), 'uuid')
                ->getQuery()->getSingleScalarResult();
            $alertes = $this->qb(Alert::class, 'a', [$site])->select('COUNT(a.id)')
                ->andWhere('a.occurredAt >= :debut AND a.occurredAt < :fin')->setParameter('debut', $debut)->setParameter('fin', $fin)
                ->getQuery()->getSingleScalarResult();

            $horsCaisse = $this->horsCaisse([$site], $debut, $fin);

            return [
                'revenue' => $t['revenue'], 'sales' => $t['saleCount'], 'crates' => $t['crates'],
                'methods' => $this->modes([$site], $debut, $fin),
                'cashDiscrepancy' => $discrepancy, 'siteEmpty' => (int) $stock, 'customerEmpty' => (int) $clients, 'alerts' => (int) $alertes,
                'outsideCash' => $horsCaisse,
            ];
        });
    }

    /**
     * Vue « Tous les sites » : chiffres du jour de chaque site (chiffre
     * d'affaires, ventes, caisses ouvertes, stocks bas, alertes non lues).
     *
     * @param Site[] $sites
     */
    private function parSite(array $sites, \DateTimeImmutable $debut, \DateTimeImmutable $fin): array
    {
        $out = [];
        foreach ($sites as $site) {
            $t = $this->totauxVentes([$site], $debut, $fin);
            $caisses = (int) $this->qb(CashSession::class, 's', [$site])->select('COUNT(s.id)')
                ->andWhere('s.status = :open')->setParameter('open', CashSessionStatus::OPEN->value)
                ->getQuery()->getSingleScalarResult();
            $bas = 0;
            foreach ($this->qb(SiteProduct::class, 's', [$site])->getQuery()->getResult() as $stock) {
                /* @var SiteProduct $stock */
                $bas += 'ok' === $stock->getStatus() ? 0 : 1;
            }
            $alertes = (int) $this->qb(Alert::class, 'a', [$site])->select('COUNT(a.id)')
                ->andWhere('a.readAt IS NULL')
                ->getQuery()->getSingleScalarResult();
            $out[] = [
                'id' => $site->getId()->toRfc4122(), 'name' => $site->getName(), 'city' => $site->getCity(),
                'revenue' => $t['revenue'], 'saleCount' => $t['saleCount'], 'crates' => $t['crates'],
                'openCashSessions' => $caisses, 'lowStock' => $bas, 'unreadAlerts' => $alertes,
            ];
        }

        return $out;
    }

    /** @return array{ca:int, nombre:int, casiers:int} */
    private function totauxVentes(array $sites, \DateTimeImmutable $debut, \DateTimeImmutable $fin): array
    {
        $r = $this->ventesQb($sites, $debut, $fin)
            ->select('COALESCE(SUM(v.total),0) AS revenue, COUNT(v.id) AS saleCount')
            ->getQuery()->getSingleResult();
        $crates = (int) $this->lines($sites, $debut, $fin)->select('COALESCE(SUM(l.quantity),0)')->getQuery()->getSingleScalarResult();

        return ['revenue' => (int) $r['revenue'], 'saleCount' => (int) $r['saleCount'], 'crates' => $crates];
    }

    /** @return array<string, int> montant par mode de paiement */
    private function modes(array $sites, \DateTimeImmutable $debut, \DateTimeImmutable $fin): array
    {
        $out = ['cash' => 0, 'mtn_momo' => 0, 'moov_money' => 0, 'credit' => 0, 'bank_transfer' => 0];
        foreach ($this->qb(Payment::class, 'p', $sites)
            ->select('p.mode AS mode, SUM(p.amount) AS total')
            ->andWhere('p.status = :v')->setParameter('v', PaymentStatus::VALID->value)
            ->andWhere('p.sale IS NOT NULL')
            ->andWhere('p.occurredAt >= :debut AND p.occurredAt < :fin')->setParameter('debut', $debut)->setParameter('fin', $fin)
            ->groupBy('p.mode')->getQuery()->getArrayResult() as $r) {
            $mode = $r['mode'] instanceof \BackedEnum ? $r['mode']->value : (string) $r['mode'];
            $out[$mode] = (int) $r['total'];
        }

        return $out;
    }

    /** Encaissements sans caisse, par personne et par mode (ventes du gérant et plus). */
    private function horsCaisse(array $sites, \DateTimeImmutable $debut, \DateTimeImmutable $fin): array
    {
        $out = [];
        $qb = $this->em->createQueryBuilder()
            ->select("CONCAT(COALESCE(u.firstName, ''), ' ', u.name) AS seller, p.mode AS mode, SUM(p.amount) AS total")
            ->from(Payment::class, 'p')->join('p.sale', 'v')->join('p.user', 'u')
            ->andWhere('v.site IN (:sites)')->setParameter('sites', $this->ids($sites))
            ->andWhere('p.cashSession IS NULL')
            ->andWhere('p.status = :valid')->setParameter('valid', PaymentStatus::VALID->value)
            ->andWhere('p.mode != :credit')->setParameter('credit', \App\Enum\PaymentMethod::CREDIT->value)
            ->andWhere('p.occurredAt >= :debut AND p.occurredAt < :fin')->setParameter('debut', $debut)->setParameter('fin', $fin)
            ->groupBy('u.id, u.firstName, u.name, p.mode')->orderBy('total', 'DESC');
        foreach ($qb->getQuery()->getArrayResult() as $r) {
            $out[] = ['seller' => trim($r['seller']), 'mode' => $r['mode'] instanceof \BackedEnum ? $r['mode']->value : (string) $r['mode'], 'amount' => (int) $r['total']];
        }

        return $out;
    }

    private function ventesQb(array $sites, \DateTimeImmutable $debut, \DateTimeImmutable $fin): QueryBuilder
    {
        return $this->qb(Sale::class, 'v', $sites)
            ->andWhere('v.status = :valid')->setParameter('valid', SaleStatus::VALID->value)
            ->andWhere('v.occurredAt >= :debut AND v.occurredAt < :fin')->setParameter('debut', $debut)->setParameter('fin', $fin);
    }

    private function lines(array $sites, \DateTimeImmutable $debut, \DateTimeImmutable $fin): QueryBuilder
    {
        return $this->em->createQueryBuilder()->from(SaleLine::class, 'l')->join('l.sale', 'v')
            ->andWhere('v.site IN (:sites)')->setParameter('sites', $this->ids($sites))
            ->andWhere('v.status = :valid')->setParameter('valid', SaleStatus::VALID->value)
            ->andWhere('v.occurredAt >= :debut AND v.occurredAt < :fin')->setParameter('debut', $debut)->setParameter('fin', $fin);
    }

    /**
     * Carte « À traiter » de l'accueil (maquette accueil.html, lot 9) : achats
     * et inventaires à valider, produits en stock bas, clients au-delà du plafond.
     *
     * @param Site[] $sites
     */
    private function aTraiter(array $sites, array $niveaux): array
    {
        $achats = (int) $this->qb(PurchaseReceipt::class, 'r', $sites)->select('COUNT(r.id)')
            ->andWhere('r.status = :st')->setParameter('st', ReceiptStatus::COUNTED->value)->getQuery()->getSingleScalarResult();
        $inventaires = (int) $this->qb(StockCount::class, 'c', $sites)->select('COUNT(c.id)')
            ->andWhere('c.status = :st')->setParameter('st', StockCountStatus::COUNTED->value)->getQuery()->getSingleScalarResult();
        $clients = $this->em->createQueryBuilder()->from(Customer::class, 'c')->select('c.id, c.name, c.moneyBalance, c.creditLimit')
            ->andWhere('c.company = :company')->setParameter('company', $sites[0]->getCompany()?->getId(), 'uuid')
            ->andWhere('c.deletedAt IS NULL')->andWhere('c.moneyBalance > c.creditLimit')
            ->orderBy('c.moneyBalance', 'DESC')->setMaxResults(20)->getQuery()->getArrayResult();

        return [
            'receiptsToValidate' => $achats,
            'stockCountsToValidate' => $inventaires,
            'lowStock' => array_values(array_map(static fn ($n) => ['product' => $n['product'], 'format' => $n['format'], 'site' => $n['site'], 'fullCrates' => $n['fullCrates'], 'threshold' => $n['threshold']],
                array_filter($niveaux, static fn ($n) => 'ok' !== $n['status']))),
            'customersOverLimit' => array_map(static fn ($c) => ['id' => $c['id'] instanceof \Symfony\Component\Uid\Uuid ? $c['id']->toRfc4122() : (string) $c['id'], 'name' => $c['name'], 'balance' => (int) $c['moneyBalance'], 'creditLimit' => (int) $c['creditLimit']], $clients),
        ];
    }

    private function qb(string $class, string $alias, array $sites): QueryBuilder
    {
        return $this->em->createQueryBuilder()->select($alias)->from($class, $alias)
            ->andWhere($alias.'.site IN (:sites)')->setParameter('sites', $this->ids($sites));
    }

    /** @return string[] identifiants binaires */
    private function ids(array $sites): array
    {
        return array_map(static fn (Site $d) => $d->getId()->toBinary(), $sites) ?: [str_repeat("\0", 16)];
    }

    private function sansFiltre(callable $fn): mixed
    {
        $filters = $this->em->getFilters();
        $active = $filters->isEnabled('site');
        $siteParam = $active ? $filters->getFilter('site')->getParameter('site') : null;
        $companyParam = $active ? $filters->getFilter('site')->getParameter('company') : null;
        if ($active) {
            $filters->disable('site');
        }
        try {
            return $fn();
        } finally {
            if ($active) {
                $filters->enable('site')
                    ->setParameter('site', trim((string) $siteParam, "'"))
                    ->setParameter('company', trim((string) $companyParam, "'"));
            }
        }
    }
}
