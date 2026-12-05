<?php

namespace App\Tests\Functional;

use App\Service\Payment\FakeMobileMoneyGateway;
use App\Service\Payment\MobileMoneyGatewayInterface;
use App\Tests\Fixtures\TestData;
use Symfony\Bundle\FrameworkBundle\Console\Application;
use Symfony\Component\Console\Tester\CommandTester;

/**
 * Lot 12 : rapprochement des paiements mobile money (passerelle simulée).
 */
class MobileMoneyTest extends AppApiTestCase
{
    public function testPaiementMtnRapprocheSansActionHumaine(): void
    {
        $v = $this->login(TestData::VENDEUR);
        $this->ouvrirCaisse($v);
        $v->request('POST', '/api/sales', ['json' => $this->venteMaquette(['paymentMethod' => 'mtn_momo', 'externalReference' => 'MP2612020001'])]);
        $v->request('POST', '/api/sales', ['json' => $this->venteMaquette(['paymentMethod' => 'moov_money', 'externalReference' => 'ECHEC-1'])]);

        $tester = new CommandTester((new Application(static::$kernel ?? static::bootKernel()))->find('app:payments:reconcile'));
        self::assertSame(0, $tester->execute([]));
        self::assertStringContainsString('Rapprochés : 1', $tester->getDisplay());
        self::assertSame(1, $this->compter('dp_payment', 'reconciled = 1'));
    }

    public function testNonRapprocheALaClotureDonneUneAlerte(): void
    {
        /** @var FakeMobileMoneyGateway $gateway */
        $gateway = static::getContainer()->get(MobileMoneyGatewayInterface::class);
        $gateway->imposer('MP-INCONNU', 'inconnu');
        $v = $this->login(TestData::VENDEUR);
        $this->ouvrirCaisse($v);
        $v->request('POST', '/api/sales', ['json' => $this->venteMaquette(['paymentMethod' => 'mtn_momo', 'externalReference' => 'ECHEC-2'])]);
        $session = $v->request('GET', '/api/cash_sessions/current')->toArray();
        $v->request('POST', $session['@id'].'/close', ['json' => ['countedCash' => 0]]);
        self::assertResponseIsSuccessful();
        self::assertSame(1, $this->compter('dp_alert', "type = 'unmatched_payment'"));
    }
}
