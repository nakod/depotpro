<?php

namespace App\Tests\Functional;

use App\Entity\Site;
use App\Tests\Fixtures\TestData;

/**
 * Paramètres du site (lot 11, maquette parametres.html) : réglages enregistrés
 * dans `dp_site.settings`, espèces toujours acceptées, mode refusé à la vente,
 * blocage au-delà du plafond désactivable, horaires d'ouverture.
 */
class ParametresTest extends AppApiTestCase
{
    public function testReglagesDuSite(): void
    {
        $gerant = $this->login(TestData::GERANT);
        $iri = $this->iri('sites', $this->data->depotA);
        $r = $gerant->request('PATCH', $iri, ['headers' => ['Content-Type' => 'application/merge-patch+json'], 'json' => [
            'name' => 'Dépôt Akpakpa', 'crateDeposit' => 4000, 'returnDelayDays' => 10,
            'settings' => ['ifu' => ' 3202600000000 ', 'openingTime' => '07:00', 'closingTime' => '21:00', 'paymentMethods' => ['mtn_momo', 'credit', 'inconnu'],
                'defaultFloat' => 50000, 'blockOverLimit' => false, 'pirate' => 1],
        ]]);
        self::assertResponseIsSuccessful();
        $s = $r->toArray()['settings'];
        self::assertSame('3202600000000', $s['ifu']);
        self::assertSame(['cash', 'mtn_momo', 'credit'], $s['paymentMethods']);
        self::assertSame(50000, $s['defaultFloat']);
        self::assertFalse($s['blockOverLimit']);
        self::assertArrayNotHasKey('pirate', $s);
        self::assertSame(50000, $gerant->request('GET', '/api/me')->toArray()['activeSite']['settings']['defaultFloat']);

        // Le caissier ne modifie pas les paramètres.
        $vendeur = $this->login(TestData::VENDEUR);
        $vendeur->request('PATCH', $iri, ['headers' => ['Content-Type' => 'application/merge-patch+json'], 'json' => ['settings' => ['defaultFloat' => 1]]]);
        self::assertResponseStatusCodeSame(403);

        // Moov Money n'est plus accepté.
        $this->ouvrirCaisse($vendeur);
        $r = $vendeur->request('POST', '/api/sales', ['json' => $this->venteMaquette(['paymentMethod' => 'moov_money', 'externalReference' => 'MV-12345'])]);
        self::assertSame(422, $r->getStatusCode());
        self::assertStringContainsString('pas accepté', $r->getContent(false));

        // Plafond non bloquant : la vente passe, le gérant est alerté.
        $gros = ['customer' => $this->iri('customers', $this->data->palmier), 'paymentMethod' => 'credit',
            'lines' => [['product' => $this->product('Guinness'), 'quantity' => 40]], 'returnedEmpty' => 40];
        $vendeur->request('POST', '/api/sales', ['json' => $gros]);
        self::assertResponseStatusCodeSame(201);
        self::assertSame(1, $this->compter('dp_alert', "type = 'credit_limit_exceeded'"));

        // Horaires d'ouverture : ils remplacent les plages des équipes.
        /** @var Site $site */
        $site = $this->em()->find(Site::class, $this->data->depotA->getId());
        $this->em()->refresh($site);
        self::assertTrue($site->isWithinHours(new \DateTimeImmutable('today 08:00')));
        self::assertFalse($site->isWithinHours(new \DateTimeImmutable('today 22:30')));
    }
}
