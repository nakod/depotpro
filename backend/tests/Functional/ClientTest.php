<?php

namespace App\Tests\Functional;

use App\Tests\Fixtures\TestData;

/**
 * Lot 9 : clients, crédits, emballages, relances.
 */
class ClientTest extends AppApiTestCase
{
    public function testFicheReconstitueeDepuisLesEcritures(): void
    {
        $vendeur = $this->login(TestData::VENDEUR);
        $this->ouvrirCaisse($vendeur);
        $bonCoin = $this->iri('customers', $this->data->bonCoin);
        // Vente à crédit, emballages au compte.
        $vendeur->request('POST', '/api/sales', ['json' => $this->venteMaquette(['customer' => $bonCoin, 'paymentMethod' => 'credit', 'crateMode' => 'on_account', 'returnedEmpty' => 5])]);
        self::assertSame([108000, 10], $this->soldes($this->data->bonCoin));
        // Paiement partiel MTN.
        $vendeur->request('POST', '/api/payments', ['json' => ['customer' => $bonCoin, 'mode' => 'mtn_momo', 'amount' => 50000, 'externalReference' => 'MP99']]);
        self::assertSame([58000, 10], $this->soldes($this->data->bonCoin));
        // Retour de 6 casiers vides.
        $r = $vendeur->request('POST', $bonCoin.'/crate-returns', ['json' => ['crates' => 6, 'product' => $this->product('Beaufort')]]);
        self::assertResponseIsSuccessful();
        self::assertSame(4, $r->toArray()['crateBalance']);
        self::assertSame([58000, 4], $this->soldes($this->data->bonCoin));
        self::assertSame([402, 96 + 5 + 6], $this->stock('Beaufort'));

        $ecritures = $vendeur->request('GET', $bonCoin.'/entries')->toArray()['member'];
        self::assertCount(4, $ecritures);
        self::assertSame(58000, array_sum(array_column($ecritures, 'amount')));
        self::assertSame(4, array_sum(array_column($ecritures, 'crates')));

        $fiche = $vendeur->request('GET', $bonCoin)->toArray();
        self::assertSame(800000 - 58000, $fiche['availableCredit']);
        self::assertSame('a_jour', $fiche['state']);
    }

    public function testImpayesDuPlusAncienAuPlusRecent(): void
    {
        $conn = $this->em()->getConnection();
        $vendeur = $this->login(TestData::VENDEUR);
        $this->ouvrirCaisse($vendeur);
        foreach ([$this->data->palmier, $this->data->bonCoin] as $c) {
            $vendeur->request('POST', '/api/sales', ['json' => $this->venteMaquette(['customer' => $this->iri('customers', $c), 'paymentMethod' => 'credit'])]);
        }
        $conn->executeStatement('UPDATE dp_customer_ledger_entry SET occurred_at = DATE_SUB(NOW(), INTERVAL 20 DAY) WHERE customer_id = ?', [$this->data->bonCoin->getId()->toBinary()]);
        $this->clientRecalcule();

        $liste = $this->login(TestData::GERANT)->request('GET', '/api/customers/unpaid')->toArray()['member'];
        self::assertSame(['Maquis Le Bon Coin', 'Maquis Le Palmier'], array_column($liste, 'name'));
        self::assertSame('retard', $liste[0]['state']);
        self::assertGreaterThanOrEqual(19, $liste[0]['daysLate']);
    }

    public function testRelanceWhatsApp(): void
    {
        $vendeur = $this->login(TestData::VENDEUR);
        $this->ouvrirCaisse($vendeur);
        $vendeur->request('POST', '/api/sales', ['json' => $this->venteMaquette(['customer' => $this->iri('customers', $this->data->bonCoin), 'paymentMethod' => 'credit', 'crateMode' => 'on_account'])]);
        $gerant = $this->login(TestData::GERANT);
        $r = $gerant->request('POST', $this->iri('customers', $this->data->bonCoin).'/reminders', ['json' => []]);
        self::assertResponseStatusCodeSame(202);
        self::assertStringContainsString('108 000 FCFA', $r->toArray()['message']);
        self::assertStringContainsString('3 casier(s)', $r->toArray()['message']);
        $this->login(TestData::VENDEUR)->request('POST', $this->iri('customers', $this->data->bonCoin).'/reminders', ['json' => []]);
        self::assertResponseStatusCodeSame(403);
    }

    private function clientRecalcule(): void
    {
        $tester = new \Symfony\Component\Console\Tester\CommandTester((new \Symfony\Bundle\FrameworkBundle\Console\Application(static::bootKernel()))->find('app:stock:rebuild'));
        $tester->execute([]);
    }
}
