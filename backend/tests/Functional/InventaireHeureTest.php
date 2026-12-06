<?php

namespace App\Tests\Functional;

use App\Tests\Fixtures\TestData;
use Symfony\Component\Uid\Uuid;

/**
 * Point 21 : stock attendu à l'heure du comptage, recomptage, périmètre,
 * correction par une opération synchronisée en retard, propriétaire seul.
 */
class InventaireHeureTest extends AppApiTestCase
{
    private function client(string $qui): \ApiPlatform\Test\Client
    {
        return TestData::PROPRIO === $qui ? $this->login($qui, ['site' => $this->data->depotA->getId()->toRfc4122()]) : $this->login($qui);
    }

    private function heure(string $modif): string
    {
        return (new \DateTimeImmutable($modif))->format(\DATE_ATOM);
    }

    /** Inventaire partiel de Castel compté par le magasinier à l'heure donnée. */
    private function compterCastel(int $pleins, int $vides, string $quand, string $qui = TestData::MAGASINIER): array
    {
        $r = $this->client($qui)->request('POST', '/api/stock_counts', ['json' => [
            'scope' => 'partial',
            'occurredAt' => $this->heure($quand),
            'lines' => [['siteProduct' => $this->siteProduct('Castel'), 'quantity' => $pleins, 'emptyCrates' => $vides, 'countedAt' => $this->heure($quand)]],
        ]]);
        self::assertResponseStatusCodeSame(201, $r->getContent(false));

        return $r->toArray();
    }

    /** Vente hors ligne de Castel envoyée par la synchro, faite à l'heure donnée. */
    private function venteSynchro(int $casiers, string $quand): void
    {
        $r = $this->login(TestData::VENDEUR, ['device' => TestData::CAISSE])->request('POST', '/api/sync', ['json' => ['operations' => [[
            'id' => (string) Uuid::v7(), 'type' => 'sale.create', 'occurredAt' => $this->heure($quand), 'payload' => [
                'id' => (string) Uuid::v7(), 'number' => 'C1-'.random_int(100000, 999999), 'returnedEmpty' => 0, 'paymentMethod' => 'cash',
                'lines' => [['product' => $this->product('Castel'), 'quantity' => $casiers]],
            ],
        ]]]]);
        self::assertSame('applied', $r->toArray()['results'][0]['status'], $r->getContent(false));
    }

    private function valider(array $inv, array $body = [], string $qui = TestData::GERANT): array
    {
        $r = $this->client($qui)->request('POST', $inv['@id'].'/validate', ['json' => $body + ['reasons' => []]]);
        self::assertResponseIsSuccessful($r->getContent(false));

        return $r->toArray();
    }

    private function motif(string $raison): array
    {
        return ['reasons' => [$this->data->produits['Castel']->getId()->toRfc4122() => $raison]];
    }

    public function testVenteApresLeComptageNeCreePasDEcart(): void
    {
        $inv = $this->compterCastel(265, 88, '-3 hours');
        $this->venteSynchro(10, '-2 hours');
        self::assertSame([255, 88], $this->stock('Castel'));

        $apercu = $this->login(TestData::GERANT)->request('GET', $inv['@id'].'/preview')->toArray();
        self::assertSame(265, $apercu['lines'][0]['expectedFull']);
        self::assertSame(-10, $apercu['lines'][0]['sinceFull']);

        $v = $this->valider($inv);
        self::assertSame('validated', $v['status']);
        self::assertSame(0, $v['lines'][0]['discrepancyFull']);
        self::assertFalse($v['withDiscrepancy']);
        self::assertSame([255, 88], $this->stock('Castel'));
        self::assertSame(0, $this->compter('dp_stock_movement', "type = 'stock_count'"));
    }

    public function testEcartCalculeALHeureDuComptage(): void
    {
        $inv = $this->compterCastel(263, 88, '-3 hours');
        $this->venteSynchro(10, '-2 hours');
        $v = $this->valider($inv, $this->motif('breakage'));
        self::assertSame(-2, $v['lines'][0]['discrepancyFull']);
        self::assertTrue($v['withDiscrepancy']);
        self::assertSame([253, 88], $this->stock('Castel'));
    }

    public function testAchatValideApresLeComptageNeCreePasDEcart(): void
    {
        $mag = $this->login(TestData::MAGASINIER);
        $achat = $mag->request('POST', '/api/purchase_receipts', ['json' => [
            'occurredAt' => $this->heure('-4 hours'),
            'lines' => [['siteProduct' => $this->siteProduct('Castel'), 'quantity' => 20]],
        ]])->toArray();
        $inv = $this->compterCastel(265, 88, '-3 hours');
        $this->login(TestData::GERANT)->request('POST', $achat['@id'].'/validate', ['json' => []]);
        self::assertResponseIsSuccessful();
        self::assertSame(285, $this->stock('Castel')[0]);
        $v = $this->valider($inv);
        self::assertSame(0, $v['lines'][0]['discrepancyFull']);
        self::assertSame(285, $this->stock('Castel')[0]);
    }

    public function testVenteFaiteAvantLeComptageEtRecueApresLaValidation(): void
    {
        $inv = $this->compterCastel(255, 88, '-3 hours');
        // Le serveur ne connaît pas encore la vente de 10 casiers faite avant le comptage : faux écart −10.
        $v = $this->valider($inv, $this->motif('unexplained'));
        self::assertSame(-10, $v['lines'][0]['discrepancyFull']);
        self::assertSame(255, $this->stock('Castel')[0]);

        $this->venteSynchro(10, '-4 hours');
        self::assertSame([255, 88], $this->stock('Castel'), 'stock final juste après la correction');
        self::assertSame(1, $this->compter('dp_stock_movement', "type = 'stock_count_correction'"));
        self::assertSame(1, $this->compter('dp_alert', "type = 'stock_count_corrected'"));
        $apres = $this->login(TestData::GERANT)->request('GET', $inv['@id'])->toArray();
        self::assertSame(0, $apres['lines'][0]['discrepancyFull']);
        self::assertSame(-10, $apres['lines'][0]['correctedFromFull']);
    }

    public function testMouvementALaMemeMinuteCompteCommeAvant(): void
    {
        $quand = (new \DateTimeImmutable('-2 hours'))->setTime((int) date('H', strtotime('-2 hours')), 0);
        $r = $this->login(TestData::MAGASINIER)->request('POST', '/api/stock_counts', ['json' => [
            'scope' => 'partial', 'occurredAt' => $quand->format(\DATE_ATOM),
            'lines' => [['siteProduct' => $this->siteProduct('Castel'), 'quantity' => 255, 'emptyCrates' => 88, 'countedAt' => $quand->format(\DATE_ATOM)]],
        ]])->toArray();
        // Vente à la même heure, connue avant la validation : déjà dans ce qui a été compté.
        $this->venteSynchro(10, $quand->format(\DATE_ATOM));
        $v = $this->valider($r);
        self::assertSame(0, $v['lines'][0]['discrepancyFull']);
    }

    public function testHeureDAppareilHorsBornes(): void
    {
        $r = $this->login(TestData::MAGASINIER)->request('POST', '/api/stock_counts', ['json' => [
            'lines' => [['siteProduct' => $this->siteProduct('Castel'), 'quantity' => 265, 'emptyCrates' => 88, 'countedAt' => $this->heure('-3 days')]],
        ]])->toArray();
        self::assertTrue($r['lines'][0]['clockCorrected']);
        self::assertGreaterThan(new \DateTimeImmutable('-5 minutes'), new \DateTimeImmutable($r['lines'][0]['countedAt']));
    }

    public function testRecomptage(): void
    {
        $inv = $this->compterCastel(250, 88, '-3 hours');
        $id = basename($this->siteProduct('Castel'));
        $renvoi = $this->valider($inv, ['recount' => [$id]]);
        self::assertSame('to_recount', $renvoi['status']);
        self::assertTrue($renvoi['lines'][0]['recount']);
        self::assertSame(265, $this->stock('Castel')[0], 'rien ne bouge');

        // Le gérant ne peut pas valider tant que le recomptage n'est pas fait.
        $this->login(TestData::GERANT)->request('POST', $inv['@id'].'/validate', ['json' => ['reasons' => []]]);
        self::assertResponseStatusCodeSame(422);

        $mag = $this->login(TestData::MAGASINIER);
        $vu = $mag->request('GET', $inv['@id'])->toArray();
        self::assertArrayNotHasKey('firstCountFull', $vu['lines'][0], 'à l\'aveugle : pas de premier chiffre');
        $r = $mag->request('POST', $inv['@id'].'/recount', ['json' => ['lines' => [
            ['siteProduct' => $this->siteProduct('Castel'), 'quantity' => 265, 'emptyCrates' => 88, 'countedAt' => $this->heure('-1 minute')],
        ]]]);
        self::assertResponseIsSuccessful($r->getContent(false));
        self::assertSame('counted', $r->toArray()['status']);

        $v = $this->valider($inv);
        self::assertSame(0, $v['lines'][0]['discrepancyFull']);
        self::assertSame(250, $v['lines'][0]['firstCountFull']);
        self::assertNotNull($v['lines'][0]['firstCountedAt']);
    }

    public function testRecomptageIncompletRefuse(): void
    {
        $r = $this->login(TestData::MAGASINIER)->request('POST', '/api/stock_counts', ['json' => ['lines' => [
            ['siteProduct' => $this->siteProduct('Castel'), 'quantity' => 1, 'emptyCrates' => 0],
            ['siteProduct' => $this->siteProduct('Guinness'), 'quantity' => 1, 'emptyCrates' => 0],
        ]]])->toArray();
        $this->valider($r, ['recount' => [basename($this->siteProduct('Castel')), basename($this->siteProduct('Guinness'))]]);
        $this->login(TestData::MAGASINIER)->request('POST', $r['@id'].'/recount', ['json' => ['lines' => [
            ['siteProduct' => $this->siteProduct('Castel'), 'quantity' => 265, 'emptyCrates' => 88],
        ]]]);
        self::assertResponseStatusCodeSame(422);
        self::assertStringContainsString('Guinness', $this->getClient()->getResponse()->getContent(false));
    }

    public function testProprietaireValideSonPropreComptage(): void
    {
        $inv = $this->compterCastel(265, 88, '-1 hour', TestData::PROPRIO);
        $v = $this->valider($inv, [], TestData::PROPRIO);
        self::assertSame('validated', $v['status']);
        self::assertTrue($v['selfValidated']);
        // Le gérant, lui, ne valide jamais son propre comptage.
        $inv2 = $this->compterCastel(265, 88, '-1 hour', TestData::GERANT);
        $this->login(TestData::GERANT)->request('POST', $inv2['@id'].'/validate', ['json' => ['reasons' => []]]);
        self::assertResponseStatusCodeSame(422);
    }

    public function testZonesAdditionneesALaValidation(): void
    {
        $g = $this->login(TestData::GERANT);
        $magasin = $g->request('POST', '/api/stock_zones', ['json' => ['label' => 'Magasin']])->toArray();
        $cour = $g->request('POST', '/api/stock_zones', ['json' => ['label' => 'Cour']])->toArray();
        $mag = $this->login(TestData::MAGASINIER);
        $a = $mag->request('POST', '/api/stock_counts', ['json' => ['scope' => 'partial', 'zone' => $magasin['@id'], 'occurredAt' => $this->heure('-2 hours'),
            'lines' => [['siteProduct' => $this->siteProduct('Castel'), 'quantity' => 200, 'emptyCrates' => 80, 'countedAt' => $this->heure('-2 hours')]]]])->toArray();
        $b = $mag->request('POST', '/api/stock_counts', ['json' => ['scope' => 'partial', 'zone' => $cour['@id'], 'occurredAt' => $this->heure('-1 hour'),
            'lines' => [['siteProduct' => $this->siteProduct('Castel'), 'quantity' => 63, 'emptyCrates' => 8, 'countedAt' => $this->heure('-1 hour')]]]])->toArray();
        self::assertSame('Magasin', $a['zoneLabel']);
        $v = $this->valider($a, $this->motif('breakage'));
        self::assertSame('validated', $v['status']);
        self::assertSame('validated', $this->login(TestData::GERANT)->request('GET', $b['@id'])->toArray()['status']);
        // 200 + 63 = 263 comptés pour 265 attendus.
        self::assertSame([263, 88], $this->stock('Castel'));
    }

    public function testCategoriesDuPerimetrePartiel(): void
    {
        $biere = $this->data->categories['beer']->getId()->toRfc4122();
        $r = $this->login(TestData::MAGASINIER)->request('POST', '/api/stock_counts', ['json' => ['scope' => 'partial', 'categories' => ['/api/categories/'.$biere],
            'lines' => [['siteProduct' => $this->siteProduct('Castel'), 'quantity' => 265, 'emptyCrates' => 88]]]]);
        self::assertResponseStatusCodeSame(201);
        self::assertSame('partial', $r->toArray()['scope']);
        self::assertSame([$biere], $r->toArray()['categories']);
        $this->login(TestData::MAGASINIER)->request('POST', '/api/stock_counts', ['json' => ['scope' => 'partial', 'categories' => [(string) Uuid::v7()],
            'lines' => [['siteProduct' => $this->siteProduct('Castel'), 'quantity' => 265, 'emptyCrates' => 88]]]]);
        self::assertResponseStatusCodeSame(422);
    }
}
