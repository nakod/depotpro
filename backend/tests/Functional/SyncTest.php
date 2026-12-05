<?php

namespace App\Tests\Functional;

use App\Tests\Fixtures\TestData;
use Symfony\Component\Uid\Uuid;

/**
 * Lot 6 : synchronisation hors ligne, une fois et une seule.
 */
class SyncTest extends AppApiTestCase
{
    private function sale(string $number, array $lines, array $extra = []): array
    {
        return ['id' => (string) Uuid::v7(), 'type' => 'sale.create', 'occurredAt' => (new \DateTimeImmutable('-1 hour'))->format(\DATE_ATOM), 'payload' => array_merge([
            'id' => (string) Uuid::v7(), 'number' => $number, 'lines' => $lines, 'returnedEmpty' => 0, 'paymentMethod' => 'cash',
        ], $extra)];
    }

    public function testCinquanteVentesEnvoyeesTroisFoisDonnentCinquanteVentes(): void
    {
        $ops = [];
        for ($i = 1; $i <= 50; ++$i) {
            $ops[] = $this->sale(\sprintf('C1-%06d', $i), [['product' => $this->product('Castel'), 'quantity' => 1]]);
        }
        $client = $this->login(TestData::VENDEUR, ['device' => TestData::CAISSE]);
        for ($envoi = 0; $envoi < 3; ++$envoi) {
            $r = $client->request('POST', '/api/sync', ['json' => ['operations' => $ops]]);
            self::assertResponseIsSuccessful();
            $res = $r->toArray()['results'];
            self::assertCount(50, $res);
            self::assertSame(['applied'], array_values(array_unique(array_column($res, 'status'))), json_encode($res[0]));
        }
        self::assertSame(50, $this->compter('dp_sale'));
        self::assertSame([215, 88], $this->stock('Castel'));
        // Le compteur de l'appareil suit le plus grand numéro reçu.
        self::assertSame(50, (int) $this->em()->getConnection()->fetchOne('SELECT last_ticket_counter FROM dp_device WHERE ticket_prefix = ?', ['C1']));
        self::assertNotNull($this->em()->getConnection()->fetchOne('SELECT last_sync_at FROM dp_device WHERE ticket_prefix = ?', ['C1']));
    }

    public function testPrixFigeHorsLigneEtPlafondDepasseEnAlerte(): void
    {
        $client = $this->login(TestData::VENDEUR, ['device' => TestData::CAISSE]);
        $r = $client->request('POST', '/api/sync', ['json' => ['operations' => [
            $this->sale('C1-000010', [['product' => $this->product('Guinness'), 'quantity' => 40, 'unitPrice' => 14000]], [
                'customer' => $this->iri('customers', $this->data->palmier), 'paymentMethod' => 'credit', 'returnedEmpty' => 40,
            ]),
        ]]])->toArray();
        self::assertSame('applied', $r['results'][0]['status']);
        // Prix affiché hors ligne gardé (14 000), plafond dépassé accepté + alerte.
        self::assertSame([560000, 0], $this->soldes($this->data->palmier));
        self::assertSame(1, $this->compter('dp_alert', "type = 'credit_limit_exceeded'"));
    }

    public function testDeuxAppareilsVendentLeDernierCasier(): void
    {
        $this->em()->getConnection()->executeStatement('UPDATE dp_site_product SET full_crates = 1 WHERE product_id = ? AND site_id = ?', [$this->data->produits['Malta Guinness']->getId()->toBinary(), $this->data->depotA->getId()->toBinary()]);
        $this->em()->getConnection()->executeStatement("INSERT INTO dp_stock_movement (id, site_id, site_product_id, type, delta_full, delta_empty, occurred_at, received_at, created, updated) VALUES (?, ?, (SELECT id FROM dp_site_product WHERE site_id = ? AND product_id = ?), 'stock_count', -95, 0, NOW(), NOW(), NOW(), NOW())",
            [Uuid::v7()->toBinary(), $this->data->depotA->getId()->toBinary(), $this->data->depotA->getId()->toBinary(), $this->data->produits['Malta Guinness']->getId()->toBinary()]);

        $a = $this->login(TestData::VENDEUR, ['device' => TestData::CAISSE]);
        $b = $this->login(TestData::VENDEUR2);
        $a->request('POST', '/api/sync', ['json' => ['operations' => [$this->sale('C1-000100', [['product' => $this->product('Malta Guinness'), 'quantity' => 1]])]]]);
        $r = $b->request('POST', '/api/sync', ['json' => ['operations' => [$this->sale('W-000100', [['product' => $this->product('Malta Guinness'), 'quantity' => 1]])]]])->toArray();
        self::assertSame('applied', $r['results'][0]['status']);
        self::assertSame(2, $this->compter('dp_sale'));
        self::assertSame(-1, $this->stock('Malta Guinness')[0]);
        self::assertSame(1, $this->compter('dp_alert', "type = 'negative_stock'"));
    }

    public function testAppareilDesactiveRejeteEtOperationInvalideRejetee(): void
    {
        $client = $this->login(TestData::VENDEUR, ['device' => TestData::CAISSE]);
        $r = $client->request('POST', '/api/sync', ['json' => ['operations' => [
            $this->sale('C1-000001', []), // ticket vide : rejet
            $this->sale('C1-000002', [['product' => $this->product('Castel'), 'quantity' => 2]]),
            ['id' => (string) Uuid::v7(), 'type' => 'inconnu.faire', 'payload' => []],
        ]]])->toArray()['results'];
        self::assertSame(['rejected', 'applied', 'rejected'], array_column($r, 'status'));
        self::assertStringContainsString('vide', $r[0]['message']);
        self::assertSame(1, $this->compter('dp_sale'));

        // Appareil désactivé par le gérant (le vendeur a encore un jeton valide sur un autre appareil).
        $op = $this->sale('T9-000001', [['product' => $this->product('Castel'), 'quantity' => 1]]);
        $r = $this->login(TestData::VENDEUR)->request('POST', '/api/sync', ['json' => ['device' => TestData::APPAREIL_INACTIF, 'operations' => [$op]]])->toArray()['results'];
        self::assertSame('rejected', $r[0]['status']);
        self::assertSame(1, $this->compter('dp_sale'));

        $state = $this->login(TestData::GERANT)->request('GET', '/api/devices/'.TestData::CAISSE.'/sync')->toArray();
        self::assertSame(3, $state['receivedOperations']);
        self::assertCount(2, $state['problems']);
    }

    public function testAutresTypesDOperations(): void
    {
        $caisse = (string) Uuid::v7();
        $vendeur = $this->login(TestData::VENDEUR, ['device' => TestData::CAISSE]);
        $r = $vendeur->request('POST', '/api/sync', ['json' => ['operations' => [
            ['id' => (string) Uuid::v7(), 'type' => 'cash.open', 'payload' => ['id' => $caisse, 'openingFloat' => 20000]],
            $this->sale('C1-000001', [['product' => $this->product('Castel'), 'quantity' => 2]], ['cashSession' => '/api/cash_sessions/'.$caisse]),
            ['id' => (string) Uuid::v7(), 'type' => 'payment.create', 'payload' => ['customer' => $this->iri('customers', $this->data->bonCoin), 'mode' => 'cash', 'amount' => 5000]],
            ['id' => (string) Uuid::v7(), 'type' => 'crate_return.create', 'payload' => ['customer' => $this->iri('customers', $this->data->bonCoin), 'crates' => 4, 'product' => $this->product('Castel')]],
            ['id' => (string) Uuid::v7(), 'type' => 'cash.close', 'payload' => ['session' => '/api/cash_sessions/'.$caisse, 'countedCash' => 46600]],
        ]]])->toArray()['results'];
        self::assertSame(['applied', 'applied', 'applied', 'applied', 'applied'], array_column($r, 'status'), json_encode($r));
        self::assertSame([-5000, -4], $this->soldes($this->data->bonCoin));
        self::assertSame('closed', $this->em()->getConnection()->fetchOne('SELECT status FROM dp_cash_session WHERE id = ?', [Uuid::fromString($caisse)->toBinary()]));

        $mag = $this->login(TestData::MAGASINIER);
        $r = $mag->request('POST', '/api/sync', ['json' => ['operations' => [
            ['id' => (string) Uuid::v7(), 'type' => 'breakage.declare', 'payload' => ['product' => $this->product('Coca-Cola'), 'fullCrates' => 2, 'reason' => 'Chute']],
            ['id' => (string) Uuid::v7(), 'type' => 'stock_count.count', 'payload' => ['lines' => [['product' => $this->product('Castel'), 'quantity' => 260, 'emptyCrates' => 90]]]],
            ['id' => (string) Uuid::v7(), 'type' => 'receipt.count', 'payload' => ['supplier' => $this->iri('suppliers', $this->data->sobebra), 'lines' => [['product' => $this->product('Castel'), 'quantity' => 10]]]],
            ['id' => (string) Uuid::v7(), 'type' => 'sale.create', 'payload' => ['lines' => [['product' => $this->product('Castel'), 'quantity' => 1]]]],
        ]]])->toArray()['results'];
        self::assertSame(['applied', 'applied', 'applied', 'rejected'], array_column($r, 'status'), json_encode($r));
        self::assertSame([52, 118], $this->stock('Coca-Cola'));
    }
}
