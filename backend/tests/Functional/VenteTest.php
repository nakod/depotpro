<?php

namespace App\Tests\Functional;

use App\Tests\Fixtures\TestData;

/**
 * Lot 5 : ventes, paiements, caisse.
 */
class VenteTest extends AppApiTestCase
{
    public function testVenteDeLaMaquette(): void
    {
        $vendeur = $this->login(TestData::VENDEUR, ['device' => TestData::CAISSE]);
        $this->ouvrirCaisse($vendeur);
        $r = $vendeur->request('POST', '/api/sales', ['json' => $this->venteMaquette()]);
        self::assertResponseStatusCodeSame(201);
        $v = $r->toArray();
        // 10 × 7 800 + 5 × 6 000 = 108 000 ; 15 consignés − 12 rendus = 3 × 3 600 = 10 800.
        self::assertSame(108000, $v['subtotal']);
        self::assertSame(15, $v['depositedCrates']);
        self::assertSame(3, $v['missingCrates']);
        self::assertSame(10800, $v['depositAmount']);
        self::assertSame(118800, $v['total']);
        self::assertSame('C1-000001', $v['number']);
        self::assertSame('Comptoir', $v['customerName']);
        self::assertArrayNotHasKey('unitPurchasePrice', $v['lines'][0]);

        // Stocks : pleins −, vides + (12 vides répartis : 10 Beaufort, 2 Coca).
        self::assertSame([402, 106], $this->stock('Beaufort'));
        self::assertSame([49, 120], $this->stock('Coca-Cola'));

        // Caisse ouverte à la volée, attendu espèces = total.
        $caisse = $vendeur->request('GET', '/api/cash_sessions/current')->toArray();
        self::assertSame(118800, $caisse['expectedCash']);

        // Le serveur recalcule : un total envoyé par la PWA est ignoré.
        $r = $vendeur->request('POST', '/api/sales', ['json' => $this->venteMaquette(['total' => 1])]);
        self::assertSame(118800, $r->toArray()['total']);
        self::assertSame('C1-000002', $r->toArray()['number']);
    }

    public function testCreditEtAuCompteInterditsAuComptoir(): void
    {
        $vendeur = $this->login(TestData::VENDEUR);
        $vendeur->request('POST', '/api/sales', ['json' => $this->venteMaquette(['paymentMethod' => 'credit'])]);
        self::assertResponseStatusCodeSame(422);
        $vendeur->request('POST', '/api/sales', ['json' => $this->venteMaquette(['crateMode' => 'on_account'])]);
        self::assertResponseStatusCodeSame(422);
        self::assertSame(0, $this->compter('dp_sale'));
        self::assertSame([412, 96], $this->stock('Beaufort'));
    }

    public function testVenteACreditAuCompteDuClient(): void
    {
        $vendeur = $this->login(TestData::VENDEUR);
        $this->ouvrirCaisse($vendeur);
        $r = $vendeur->request('POST', '/api/sales', ['json' => $this->venteMaquette([
            'customer' => $this->iri('customers', $this->data->bonCoin), 'paymentMethod' => 'credit', 'crateMode' => 'on_account', 'returnedEmpty' => 10,
        ])]);
        self::assertResponseStatusCodeSame(201);
        self::assertSame(108000, $r->toArray()['total']);
        // Doit 108 000 FCFA et 5 casiers.
        self::assertSame([108000, 5], $this->soldes($this->data->bonCoin));
    }

    public function testPlafondDeCredit(): void
    {
        $gros = ['customer' => $this->iri('customers', $this->data->palmier), 'paymentMethod' => 'credit',
            'lines' => [['product' => $this->product('Guinness'), 'quantity' => 40]], 'returnedEmpty' => 40]; // 576 000 > 500 000
        $this->login(TestData::VENDEUR)->request('POST', '/api/sales', ['json' => $gros]);
        self::assertResponseStatusCodeSame(422);

        $gerant = $this->login(TestData::GERANT);
        $gerant->request('POST', '/api/sales', ['json' => $gros + ['exceedLimit' => true]]);
        self::assertResponseStatusCodeSame(422); // motif obligatoire
        $gerant->request('POST', '/api/sales', ['json' => $gros + ['exceedLimit' => true, 'overrideReason' => 'Mariage, accord du patron']]);
        self::assertResponseStatusCodeSame(201);
        self::assertSame(1, $this->compter('dp_alert', "type = 'credit_limit_exceeded'"));
    }

    public function testAnnulationRetablitStockEtSolde(): void
    {
        $vendeur = $this->login(TestData::VENDEUR);
        $this->ouvrirCaisse($vendeur);
        $sale = $vendeur->request('POST', '/api/sales', ['json' => $this->venteMaquette([
            'customer' => $this->iri('customers', $this->data->bonCoin), 'paymentMethod' => 'credit', 'crateMode' => 'on_account',
        ])])->toArray();
        self::assertSame([108000, 3], $this->soldes($this->data->bonCoin));

        $this->login(TestData::VENDEUR)->request('POST', $sale['@id'].'/cancel', ['json' => ['reason' => 'erreur']]);
        self::assertResponseStatusCodeSame(403);

        $r = $this->login(TestData::GERANT)->request('POST', $sale['@id'].'/cancel', ['json' => ['reason' => 'Erreur de produit']]);
        self::assertResponseIsSuccessful();
        self::assertSame('cancelled', $r->toArray()['status']);
        self::assertSame([412, 96], $this->stock('Beaufort'));
        self::assertSame([54, 118], $this->stock('Coca-Cola'));
        self::assertSame([0, 0], $this->soldes($this->data->bonCoin));
        self::assertSame(1, $this->compter('dp_sale'));
        self::assertSame(1, $this->compter('dp_audit_log', "action = 'sale.cancel'"));
    }

    public function testPaiementFractionneEtEncaissementDeCreance(): void
    {
        $vendeur = $this->login(TestData::VENDEUR);
        $this->ouvrirCaisse($vendeur);
        $vendeur->request('POST', '/api/sales', ['json' => $this->venteMaquette([
            'customer' => $this->iri('customers', $this->data->bonCoin),
            'payments' => [['mode' => 'cash', 'amount' => 18800], ['mode' => 'mtn_momo', 'amount' => 50000, 'externalReference' => 'MP123'], ['mode' => 'credit', 'amount' => 50000]],
        ])]);
        self::assertResponseStatusCodeSame(201);
        self::assertSame([50000, 0], $this->soldes($this->data->bonCoin));

        $vendeur->request('POST', '/api/payments', ['json' => ['customer' => $this->iri('customers', $this->data->bonCoin), 'mode' => 'cash', 'amount' => 20000]]);
        self::assertResponseStatusCodeSame(201);
        self::assertSame([30000, 0], $this->soldes($this->data->bonCoin));

        $rapport = $vendeur->request('GET', '/api/cash-report')->toArray();
        self::assertSame(18800 + 20000, $rapport['expected']['cash']);
        self::assertSame(50000, $rapport['expected']['mtn_momo']);
        self::assertSame(50000, $rapport['expected']['credit']);
        self::assertCount(1, $rapport['creditSales']);
        self::assertCount(1, $rapport['collectedReceivables']);
    }

    public function testClotureDeCaisseEtVerrouillage(): void
    {
        $vendeur = $this->login(TestData::VENDEUR);
        $session = $vendeur->request('POST', '/api/cash_sessions', ['json' => ['openingFloat' => 50000]])->toArray();
        self::assertResponseStatusCodeSame(201);
        $vendeur->request('POST', '/api/cash_sessions', ['json' => ['openingFloat' => 0]]);
        self::assertResponseStatusCodeSame(422);
        $vendeur->request('POST', '/api/sales', ['json' => $this->venteMaquette()]);

        // Un autre vendeur ne clôture pas cette caisse et ne la voit pas.
        $autre = $this->login(TestData::VENDEUR2);
        $autre->request('POST', $session['@id'].'/close', ['json' => ['countedCash' => 0]]);
        self::assertResponseStatusCodeSame(403);
        self::assertCount(0, $autre->request('GET', '/api/cash_sessions')->toArray()['member']);

        // Écart sans explication (ou trop courte) : refusé.
        $r = $vendeur->request('POST', $session['@id'].'/close', ['json' => ['countedCash' => 160000]]);
        self::assertSame(422, $r->getStatusCode());
        $r = $vendeur->request('POST', $session['@id'].'/close', ['json' => ['countedCash' => 168700, 'justification' => 'oui']]);
        self::assertSame(422, $r->getStatusCode());
        $r = $vendeur->request('POST', $session['@id'].'/close', ['json' => ['countedCash' => 160000, 'justification' => 'Billet manquant']]);
        self::assertSame(200, $r->getStatusCode(), $r->getContent(false));
        self::assertSame(168800, $r->toArray()['expectedCash']);
        self::assertSame(-8800, $r->toArray()['discrepancy']);
        self::assertSame('closed', $r->toArray()['status']);
        self::assertSame(1, $this->compter('dp_alert', "type = 'cash_discrepancy'"));

        // Aucune vente dans une caisse clôturée.
        $r = $vendeur->request('POST', '/api/sales', ['json' => $this->venteMaquette(['cashSession' => $session['@id']])]);
        self::assertSame(422, $r->getStatusCode());

        // Le gérant voit toutes les caisses et valide.
        $gerant = $this->login(TestData::GERANT);
        self::assertCount(1, $gerant->request('GET', '/api/cash_sessions')->toArray()['member']);
        $gerant->request('POST', $session['@id'].'/validate');
        self::assertResponseIsSuccessful();
    }

    public function testCaissierSansCaisseRefuseEtGerantSansCaisseAccepte(): void
    {
        $vendeur = $this->login(TestData::VENDEUR);
        $vendeur->request('POST', '/api/sales', ['json' => $this->venteMaquette()]);
        self::assertResponseStatusCodeSame(422);
        self::assertStringContainsString('Ouvrez votre caisse', $vendeur->getResponse()->getContent(false));

        $gerant = $this->login(TestData::GERANT);
        $r = $gerant->request('POST', '/api/sales', ['json' => $this->venteMaquette(['paymentMethod' => 'cash'])]);
        self::assertResponseStatusCodeSame(201);
        self::assertNull($r->toArray()['cashSession']);
        self::assertSame(1, $this->compter('dp_sale', 'cash_session_id IS NULL'));
        self::assertSame(0, $this->compter('dp_payment', 'cash_session_id IS NOT NULL'));

        $session = $this->ouvrirCaisse($gerant, 1000);
        $r = $gerant->request('POST', '/api/sales', ['json' => $this->venteMaquette(['paymentMethod' => 'cash'])]);
        self::assertResponseStatusCodeSame(201);
        self::assertStringEndsWith($session['id'], $r->toArray()['cashSession']);
        self::assertSame(1000 + 118800, $gerant->request('GET', '/api/cash_sessions/current')->toArray()['expectedCash']);
    }

    public function testVenteHorsLigneSansCaisseAccepteeEtAlerte(): void
    {
        $vendeur = $this->login(TestData::VENDEUR);
        $operation = [
            'id' => (string) \Symfony\Component\Uid\Uuid::v7(),
            'type' => 'sale.create',
            'occurredAt' => (new \DateTimeImmutable('-1 hour'))->format(\DATE_ATOM),
            'payload' => ['id' => (string) \Symfony\Component\Uid\Uuid::v7(), 'lines' => [['product' => $this->product('Castel'), 'quantity' => 1]], 'returnedEmpty' => 1, 'paymentMethod' => 'cash'],
        ];
        $r = $vendeur->request('POST', '/api/sync', ['json' => ['operations' => [$operation]]])->toArray()['results'];
        self::assertSame('applied', $r[0]['status'], json_encode($r));
        self::assertSame(1, $this->compter('dp_alert', "type = 'cash_offline_sale'"));
        self::assertNotNull($vendeur->request('GET', '/api/cash_sessions/current')->toArray());
    }

    public function testRapportJournalierEncaissementHorsCaisse(): void
    {
        $gerant = $this->login(TestData::GERANT);
        $gerant->request('POST', '/api/sales', ['json' => $this->venteMaquette(['paymentMethod' => 'cash'])]);
        self::assertResponseStatusCodeSame(201);
        $resume = static::getContainer()->get(\App\Service\ReportService::class)->resumeJour($this->data->depotA, new \DateTimeImmutable('today'));
        self::assertNotEmpty($resume['outsideCash']);
        self::assertSame(118800, $resume['outsideCash'][0]['amount']);
        self::assertSame('cash', $resume['outsideCash'][0]['mode']);
    }

    public function testFiltresVenteParVendeurEtModeDePaiement(): void
    {
        $vendeur = $this->login(TestData::VENDEUR);
        $this->ouvrirCaisse($vendeur);
        $vendeur->request('POST', '/api/sales', ['json' => $this->venteMaquette(['paymentMethod' => 'cash'])]);
        self::assertResponseStatusCodeSame(201);

        $gerant = $this->login(TestData::GERANT);
        $caissier = $gerant->request('GET', '/api/sales', ['query' => ['paymentMethod' => 'cash']])->toArray();
        self::assertSame(1, $caissier['totalItems']);
        $credit = $gerant->request('GET', '/api/sales', ['query' => ['paymentMethod' => 'credit']])->toArray();
        self::assertSame(0, $credit['totalItems']);
        $vendeurId = $this->data->users[TestData::VENDEUR]->getId()->toRfc4122();
        $parVendeur = $gerant->request('GET', '/api/sales', ['query' => ['seller' => '/api/users/'.$vendeurId]])->toArray();
        self::assertSame(1, $parVendeur['totalItems']);
    }

    public function testDirecteurEtProprietaireSansCaisse(): void
    {
        $directeur = (new \App\Entity\User())
            ->setName('Directeur')->setPhone('+22997000008')->setRoles([])
            ->setPassword(password_hash(TestData::CODE, \PASSWORD_BCRYPT, ['cost' => 4]))
            ->setPinHash(password_hash(TestData::CODE, \PASSWORD_BCRYPT, ['cost' => 4]))
            ->setShift(\App\Enum\Shift::EVENING);
        $this->em()->persist($directeur);
        $this->em()->persist(new \App\Entity\Membership($directeur, $this->data->company, \App\Enum\MemberRole::DIRECTOR, null));
        $this->em()->flush();

        $site = $this->data->depotA->getId()->toRfc4122();
        foreach ([[TestData::PROPRIO, 'propriétaire'], ['+22997000008', 'directeur']] as [$tel, $role]) {
            $client = $this->login($tel, ['site' => $site]);
            $r = $client->request('POST', '/api/sales', ['json' => $this->venteMaquette(['paymentMethod' => 'cash'])]);
            self::assertResponseStatusCodeSame(201, $role.': '.$r->getContent(false));
            self::assertNull($r->toArray()['cashSession'], $role);
        }
        self::assertSame(2, $this->compter('dp_sale', 'cash_session_id IS NULL'));
    }

    public function testEncaissementEspecesCaisseObligatoirePourLeCaissier(): void
    {
        $gerant = $this->login(TestData::GERANT);
        $gerant->request('POST', '/api/sales', ['json' => $this->venteMaquette([
            'customer' => $this->iri('customers', $this->data->bonCoin), 'paymentMethod' => 'credit', 'crateMode' => 'on_account',
        ])]);
        self::assertResponseStatusCodeSame(201);
        self::assertSame([108000, 3], $this->soldes($this->data->bonCoin));
        self::assertContains('ROLE_MANAGER', $gerant->request('GET', '/api/me')->toArray()['roles']);

        $vendeur = $this->login(TestData::VENDEUR);
        $vendeur->request('POST', '/api/payments', ['json' => [
            'customer' => $this->iri('customers', $this->data->bonCoin), 'mode' => 'cash', 'amount' => 10000,
        ]]);
        self::assertResponseStatusCodeSame(422);
        self::assertStringContainsString('caisse', $vendeur->getResponse()->getContent(false));

        $gerant = $this->login(TestData::GERANT);
        $r = $gerant->request('POST', '/api/payments', ['json' => [
            'customer' => $this->iri('customers', $this->data->bonCoin), 'mode' => 'cash', 'amount' => 10000,
        ]]);
        self::assertResponseStatusCodeSame(201, $r->getContent(false));
        self::assertNull($r->toArray()['cashSession']);
        self::assertSame(0, $this->compter('dp_cash_session'));
        self::assertSame(0, $this->compter('dp_payment', 'cash_session_id IS NOT NULL'));
        self::assertSame([98000, 3], $this->soldes($this->data->bonCoin));
    }

    public function testFiltresVenteCompletsEtCloisonnementCaissier(): void
    {
        $v1 = $this->login(TestData::VENDEUR, ['device' => TestData::CAISSE]);
        $this->ouvrirCaisse($v1);
        $s1 = $v1->request('POST', '/api/sales', ['json' => $this->venteMaquette([
            'customer' => $this->iri('customers', $this->data->bonCoin), 'paymentMethod' => 'cash',
        ])])->toArray();
        self::assertResponseStatusCodeSame(201);

        $v2 = $this->login(TestData::VENDEUR2);
        $this->ouvrirCaisse($v2);
        $s2 = $v2->request('POST', '/api/sales', ['json' => $this->venteMaquette(['paymentMethod' => 'cash'])])->toArray();
        self::assertResponseStatusCodeSame(201);

        $gerant = $this->login(TestData::GERANT);
        self::assertSame(2, $gerant->request('GET', '/api/sales', ['query' => ['status' => 'valid']])->toArray()['totalItems']);
        self::assertSame(1, $gerant->request('GET', '/api/sales', ['query' => ['customer' => $this->iri('customers', $this->data->bonCoin)]])->toArray()['totalItems']);
        self::assertSame(1, $gerant->request('GET', '/api/sales', ['query' => ['number' => $s1['number']]])->toArray()['totalItems']);
        self::assertSame(2, $gerant->request('GET', '/api/sales', ['query' => ['occurredAt' => ['after' => (new \DateTimeImmutable('-1 day'))->format(\DATE_ATOM)]]])->toArray()['totalItems']);
        self::assertSame(0, $gerant->request('GET', '/api/sales', ['query' => ['paymentMethod' => 'mtn_momo']])->toArray()['totalItems']);
        $parV1 = $gerant->request('GET', '/api/sales', ['query' => ['seller' => $this->iri('users', $this->data->users[TestData::VENDEUR])]])->toArray();
        self::assertSame(1, $parV1['totalItems']);
        self::assertSame($s1['number'], $parV1['member'][0]['number']);

        // Un caissier ne voit que ses ventes, même avec un filtre large.
        $vuesParV2 = $v2->request('GET', '/api/sales?paymentMethod=cash')->toArray();
        self::assertSame(1, $vuesParV2['totalItems']);
        self::assertSame($s2['number'], $vuesParV2['member'][0]['number']);

        $gerant->request('POST', $s2['@id'].'/cancel', ['json' => ['reason' => 'Erreur de saisie']]);
        self::assertResponseIsSuccessful();
        self::assertSame(1, $gerant->request('GET', '/api/sales', ['query' => ['status' => 'cancelled']])->toArray()['totalItems']);
    }

    public function testRapportHorsCaisseParPersonneEtMode(): void
    {
        $gerant = $this->login(TestData::GERANT);
        $gerant->request('POST', '/api/sales', ['json' => $this->venteMaquette([
            'payments' => [['mode' => 'cash', 'amount' => 50000], ['mode' => 'mtn_momo', 'amount' => 68800, 'externalReference' => 'MP-HORS-CAISSE']],
        ])]);
        self::assertResponseStatusCodeSame(201);
        $resume = static::getContainer()->get(\App\Service\ReportService::class)->resumeJour($this->data->depotA, new \DateTimeImmutable('today'));
        self::assertCount(2, $resume['outsideCash']);
        $parMode = array_column($resume['outsideCash'], 'amount', 'mode');
        self::assertSame(50000, $parMode['cash']);
        self::assertSame(68800, $parMode['mtn_momo']);
        self::assertSame('Test Kpadonou', $resume['outsideCash'][0]['seller']);

        $tdb = static::getContainer()->get(\App\Service\ReportService::class)->tableauDeBord([$this->data->depotA], new \DateTimeImmutable('today'));
        self::assertCount(2, $tdb['outsideCash']);
        self::assertSame(50000, array_column($tdb['outsideCash'], 'amount', 'mode')['cash']);
    }

    public function testEspecesPeuventDepasserEtMonnaieNonEnregistree(): void
    {
        $vendeur = $this->login(TestData::VENDEUR);
        $this->ouvrirCaisse($vendeur);
        $r = $vendeur->request('POST', '/api/sales', ['json' => $this->venteMaquette([
            'payments' => [['mode' => 'cash', 'amount' => 130000]],
        ])]);
        self::assertResponseStatusCodeSame(201, $r->getContent(false));
        self::assertSame(118800, $r->toArray()['total']);
        $paiement = $vendeur->request('GET', '/api/payments/'.$r->toArray()['payments'][0]['id'])->toArray();
        self::assertSame(118800, $paiement['amount']);
        self::assertSame(118800, $vendeur->request('GET', '/api/cash_sessions/current')->toArray()['expectedCash']);

        $vendeur->request('POST', '/api/sales', ['json' => $this->venteMaquette([
            'payments' => [['mode' => 'mtn_momo', 'amount' => 130000, 'externalReference' => 'MP-OVER']],
        ])]);
        self::assertResponseStatusCodeSame(422);
    }

    public function testTicketPdf(): void
    {
        $vendeur = $this->login(TestData::VENDEUR, ['device' => TestData::CAISSE]);
        $this->ouvrirCaisse($vendeur);
        $v = $vendeur->request('POST', '/api/sales', ['json' => $this->venteMaquette()])->toArray();
        $r = $vendeur->request('GET', $v['@id'].'/ticket.pdf');
        self::assertResponseIsSuccessful();
        self::assertStringStartsWith('%PDF', $r->getContent());
        $this->login(TestData::VENDEUR_B)->request('GET', $v['@id'].'/ticket.pdf');
        self::assertResponseStatusCodeSame(404);
    }
}
