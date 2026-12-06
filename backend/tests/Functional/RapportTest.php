<?php

namespace App\Tests\Functional;

use App\Tests\Fixtures\TestData;

/**
 * Lot 11 : tableau de bord et rapports sur un jeu de données connu.
 */
class RapportTest extends AppApiTestCase
{
    private function ventes(): void
    {
        $v = $this->login(TestData::VENDEUR);
        $this->ouvrirCaisse($v);
        $v->request('POST', '/api/sales', ['json' => $this->venteMaquette()]); // 118 800, espèces
        $v->request('POST', '/api/sales', ['json' => $this->venteMaquette(['customer' => $this->iri('customers', $this->data->bonCoin), 'paymentMethod' => 'credit', 'crateMode' => 'on_account'])]); // 108 000
        $vendeurB = $this->login(TestData::VENDEUR_B);
        $this->ouvrirCaisse($vendeurB);
        $vendeurB->request('POST', '/api/sales', ['json' => ['lines' => [['product' => $this->product('Castel'), 'quantity' => 2]], 'returnedEmpty' => 2]]); // 14 400 (dépôt B)
    }

    public function testTableauDeBord(): void
    {
        $this->ventes();
        $tdb = $this->login(TestData::GERANT)->request('GET', '/api/dashboard')->toArray();
        self::assertSame(226800, $tdb['todaySales']['revenue']);
        self::assertSame(2, $tdb['todaySales']['saleCount']);
        self::assertSame(30, $tdb['todaySales']['crates']);
        self::assertSame(118800, $tdb['todayPaymentMethods']['cash']);
        self::assertSame(108000, $tdb['todayPaymentMethods']['credit']);
        self::assertSame(108000, $tdb['receivables']);
        self::assertSame(3, $tdb['emptyAtCustomers']);
        self::assertCount(7, $tdb['last7Days']);
        self::assertCount(2, $tdb['latestSales']);
        self::assertSame('La Béninoise', $tdb['stockLevels'][0]['product']);
        // Accueil (lot 9) : valeur du stock, dette fournisseurs, « À traiter ».
        self::assertGreaterThan(0, $tdb['stockValue']);
        self::assertIsInt($tdb['supplierDebt']);
        self::assertSame(0, $tdb['toHandle']['receiptsToValidate']);
        self::assertSame(0, $tdb['toHandle']['stockCountsToValidate']);
        self::assertSame(\count(array_filter($tdb['stockLevels'], static fn ($n) => 'ok' !== $n['status'])) > 0, \count($tdb['toHandle']['lowStock']) > 0);
        self::assertIsArray($tdb['toHandle']['customersOverLimit']);

        $this->login(TestData::VENDEUR)->request('GET', '/api/dashboard');
        self::assertResponseStatusCodeSame(403);
    }

    public function testRapportDesVentesEtMarges(): void
    {
        $this->ventes();
        $r = $this->login(TestData::GERANT)->request('GET', '/api/reports/sales?period=week')->toArray();
        self::assertSame(226800, $r['revenue']);
        // Marges figées : 2 × (10 × 800 + 5 × 700).
        self::assertSame(2 * (10 * 800 + 5 * 700), $r['margin']);
        self::assertSame(113400, $r['averageBasket']);
        self::assertSame('Beaufort', $r['salesByProduct'][0]['product']);
        self::assertSame(['issued' => 30, 'returned' => 24, 'depositPaid' => 10800, 'onAccount' => 3], $r['crateFlows']);
        self::assertCount(7, $r['trend']);
        self::assertCount(7, $r['chart']);
        self::assertSame(108000, $r['receivables']);

        // Lot 10 : aujourd'hui (par tranche de 2 h) et ce mois (par semaine).
        $jour = $this->login(TestData::GERANT)->request('GET', '/api/reports/sales?period=day')->toArray();
        self::assertSame(226800, $jour['revenue']);
        self::assertSame($jour['from'], $jour['to']);
        self::assertSame('6h', $jour['chart'][0]['label']);
        self::assertSame(226800, array_sum(array_column($jour['chart'], 'revenue')));
        $mois = $this->login(TestData::GERANT)->request('GET', '/api/reports/sales?period=month')->toArray();
        self::assertStringEndsWith('-01', $mois['from']);
        self::assertSame('Sem. 1', $mois['chart'][0]['label']);
        self::assertSame(226800, $mois['revenue']);

        $csv = $this->login(TestData::GERANT)->request('GET', '/api/reports/sales?period=month&format=csv');
        self::assertStringContainsString('text/csv', $csv->getHeaders()['content-type'][0]);
        self::assertStringContainsString('Beaufort', $csv->getContent());
        self::assertStringContainsString('Vides rendus', $csv->getContent());
    }

    public function testVueConsolideeDuProprietaire(): void
    {
        $this->ventes();
        $proprio = $this->login(TestData::PROPRIO, ['site' => $this->data->depotA->getId()->toRfc4122()]);
        $tout = $proprio->request('GET', '/api/reports/sales?site=all')->toArray();
        self::assertSame(226800 + 14400, $tout['revenue']);
        self::assertCount(2, $tout['sites']);
        $b = $proprio->request('GET', '/api/dashboard?site='.$this->data->depotB->getId()->toRfc4122())->toArray();
        self::assertSame(14400, $b['todaySales']['revenue']);

        $this->login(TestData::GERANT)->request('GET', '/api/reports/sales?site=all');
        self::assertResponseStatusCodeSame(403);
    }
}
