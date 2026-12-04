<?php

namespace App\Tests\Functional;

use App\Tests\Fixtures\TestData;

/**
 * Lot 3 : catalogue, prix, clients, synchronisation différentielle.
 */
class ReferentielTest extends AppApiTestCase
{
    public function testVendeurSansPrixDAchatGerantAvec(): void
    {
        $vendeur = $this->login(TestData::VENDEUR)->request('GET', '/api/products?q=beaufort')->toArray();
        self::assertCount(1, $vendeur['member']);
        self::assertSame(7800, $vendeur['member'][0]['salePrice']);
        self::assertSame(412, $vendeur['member'][0]['fullCrates']);
        self::assertArrayNotHasKey('purchasePrice', $vendeur['member'][0]);

        $magasinier = $this->login(TestData::MAGASINIER)->request('GET', '/api/stocks')->toArray();
        self::assertArrayNotHasKey('purchaseValue', $magasinier['member'][0]);

        $gerant = $this->login(TestData::GERANT)->request('GET', '/api/products?q=beaufort')->toArray();
        self::assertSame(7000, $gerant['member'][0]['purchasePrice']);
    }

    public function testChangementDePrixCreeUneLigneEtSeVoitAuxAppareils(): void
    {
        $this->vieillir();
        $gerant = $this->login(TestData::GERANT);
        $oldValues = (new \DateTimeImmutable('-1 minute'))->format('Y-m-d H:i:s');
        $gerant->request('POST', '/api/product_prices', ['json' => ['product' => $this->product('Castel'), 'purchasePrice' => 6500, 'salePrice' => 7500]]);
        self::assertResponseStatusCodeSame(201);
        self::assertSame(3, $this->compter('dp_product_price', 'product_id = ?', [$this->data->produits['Castel']->getId()->toBinary()]));

        $diff = $this->login(TestData::VENDEUR)->request('GET', '/api/products?updated[after]='.urlencode($oldValues))->toArray();
        self::assertSame(['Castel'], array_column($diff['member'], 'name'));
        self::assertSame(7500, $diff['member'][0]['salePrice']);

        $this->login(TestData::VENDEUR)->request('POST', '/api/product_prices', ['json' => ['product' => $this->product('Castel'), 'purchasePrice' => 1, 'salePrice' => 2]]);
        self::assertResponseStatusCodeSame(403);
        self::assertSame(1, $this->compter('dp_audit_log', "action = 'price.update'"));
    }

    public function testSuppressionLogiqueVisibleParLaSynchro(): void
    {
        $this->vieillir();
        $gerant = $this->login(TestData::GERANT);
        $oldValues = (new \DateTimeImmutable('-1 minute'))->format('Y-m-d H:i:s');
        $gerant->request('DELETE', $this->iri('customers', $this->data->palmier));
        self::assertResponseStatusCodeSame(204);

        $liste = $gerant->request('GET', '/api/customers')->toArray();
        self::assertNotContains('Maquis Le Palmier', array_column($liste['member'], 'name'));

        $diff = $gerant->request('GET', '/api/customers?updated[after]='.urlencode($oldValues))->toArray();
        self::assertSame(['Maquis Le Palmier'], array_column($diff['member'], 'name'));
        self::assertNotNull($diff['member'][0]['deletedAt']);
    }

    /** Le référentiel chargé par setUp date d'hier : seuls les changements du test sont « après ». */
    private function vieillir(): void
    {
        foreach (['dp_product', 'dp_customer', 'dp_product_price', 'dp_stock'] as $t) {
            $this->em()->getConnection()->executeStatement("UPDATE $t SET updated = '2020-01-01 00:00:00'");
        }
    }

    public function testVerrouOptimiste(): void
    {
        $gerant = $this->login(TestData::GERANT);
        $client = $gerant->request('GET', $this->iri('customers', $this->data->bonCoin))->toArray();
        $v = $client['version'];
        $gerant->request('PATCH', $this->iri('customers', $this->data->bonCoin), ['json' => ['creditLimit' => 900000, 'version' => $v], 'headers' => ['content-type' => 'application/merge-patch+json']]);
        self::assertResponseIsSuccessful();
        $gerant->request('PATCH', $this->iri('customers', $this->data->bonCoin), ['json' => ['creditLimit' => 950000, 'version' => $v], 'headers' => ['content-type' => 'application/merge-patch+json']]);
        self::assertResponseStatusCodeSame(409);
    }

    public function testSoldesNonModifiablesEtCreationClient(): void
    {
        $gerant = $this->login(TestData::GERANT);
        $r = $gerant->request('POST', '/api/customers', ['json' => ['name' => 'Bar Nouveau', 'type' => 'bar', 'creditLimit' => 100000, 'moneyBalance' => 999]]);
        self::assertResponseStatusCodeSame(201);
        self::assertSame(0, $r->toArray()['moneyBalance']);
        self::assertSame('a_jour', $r->toArray()['state']);

        $this->login(TestData::VENDEUR)->request('POST', '/api/customers', ['json' => ['name' => 'X', 'type' => 'bar']]);
        self::assertResponseStatusCodeSame(403);
    }

    public function testRechercheEtTri(): void
    {
        $r = $this->login(TestData::VENDEUR)->request('GET', '/api/customers?q=palm')->toArray();
        self::assertSame(['Maquis Le Palmier'], array_column($r['member'], 'name'));
        $r = $this->login(TestData::VENDEUR)->request('GET', '/api/products?order[name]=desc&category=beer')->toArray();
        self::assertSame('La Béninoise', $r['member'][0]['name']);
    }
}
