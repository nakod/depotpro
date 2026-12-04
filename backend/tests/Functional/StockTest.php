<?php

namespace App\Tests\Functional;

use App\Tests\Fixtures\TestData;
use Symfony\Bundle\FrameworkBundle\Console\Application;
use Symfony\Component\Console\Tester\CommandTester;

/**
 * Lot 4 : journaux de stock, casse, reconstruction.
 */
class StockTest extends AppApiTestCase
{
    public function testCasseEcritUnMouvementEtLeStock(): void
    {
        $mag = $this->login(TestData::MAGASINIER);
        $r = $mag->request('POST', '/api/breakages', ['json' => ['product' => $this->product('Coca-Cola'), 'fullCrates' => 1, 'reason' => 'Casse au déchargement']]);
        self::assertResponseStatusCodeSame(201);
        self::assertSame('breakage', $r->toArray()['type']);
        self::assertSame([53, 118], $this->stock('Coca-Cola'));

        $mvts = $mag->request('GET', '/api/stock_movements?type=breakage')->toArray();
        self::assertCount(1, $mvts['member']);

        $this->login(TestData::VENDEUR)->request('POST', '/api/breakages', ['json' => ['product' => $this->product('Coca-Cola'), 'fullCrates' => 1, 'reason' => 'x']]);
        self::assertResponseStatusCodeSame(403);
    }

    public function testJournalAjoutSeul(): void
    {
        $mag = $this->login(TestData::MAGASINIER);
        $mvts = $mag->request('GET', '/api/stock_movements')->toArray();
        $id = $mvts['member'][0]['@id'];
        $mag->request('PATCH', $id, ['json' => ['deltaFull' => 1000], 'headers' => ['content-type' => 'application/merge-patch+json']]);
        self::assertResponseStatusCodeSame(405);
        $mag->request('DELETE', $id);
        self::assertResponseStatusCodeSame(405);
        $this->login(TestData::GERANT)->request('PATCH', '/api/stocks/'.basename($this->stockIri()), ['json' => ['fullCrates' => 9999, 'alertThreshold' => 50], 'headers' => ['content-type' => 'application/merge-patch+json']]);
        self::assertResponseIsSuccessful();
        self::assertSame(412, $this->stock('Beaufort')[0]);
    }

    public function testVentesSuccessivesStockExactEtRebuildSansEcart(): void
    {
        $vendeur = $this->login(TestData::VENDEUR);
        $vendeur2 = $this->login(TestData::VENDEUR2);
        for ($i = 0; $i < 5; ++$i) {
            foreach ([$vendeur, $vendeur2] as $c) {
                $r = $c->request('POST', '/api/sales', ['json' => ['lines' => [['product' => $this->product('Guinness'), 'quantity' => 3]], 'returnedEmpty' => 3]]);
                self::assertSame(201, $r->getStatusCode(), $r->getContent(false));
            }
        }
        self::assertSame([184 - 30, 61 + 30], $this->stock('Guinness'));

        $tester = new CommandTester((new Application(static::bootKernel()))->find('app:stock:rebuild'));
        self::assertSame(0, $tester->execute(['--check' => true]));
        self::assertStringContainsString('Aucun écart', $tester->getDisplay());

        // Un cache faussé est détecté puis corrigé.
        $this->em()->getConnection()->executeStatement('UPDATE dp_stock SET full_crates = 1 WHERE product_id = ?', [$this->data->produits['Guinness']->getId()->toBinary()]);
        self::assertSame(1, $tester->execute(['--check' => true]));
        self::assertSame(0, $tester->execute([]));
        self::assertSame(154, $this->stock('Guinness')[0]);
    }

    private function stockIri(): string
    {
        $stocks = $this->login(TestData::GERANT)->request('GET', '/api/stocks')->toArray();

        return array_values(array_filter($stocks['member'], static fn ($s) => 'Beaufort' === $s['productName']))[0]['@id'];
    }
}
