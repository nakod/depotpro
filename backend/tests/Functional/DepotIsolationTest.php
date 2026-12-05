<?php

namespace App\Tests\Functional;

use App\Tests\Fixtures\TestData;

/**
 * Lot 1 / étape 2 : isolation entre compagnies et entre sites d'une compagnie.
 * Le référentiel (produits, fournisseurs, clients) est partagé au niveau de la
 * compagnie ; le stock et les opérations sont isolés par site.
 */
class DepotIsolationTest extends AppApiTestCase
{
    public function testReferentielPartageDansLaCompagnie(): void
    {
        // Clients et produits sont au niveau compagnie : le vendeur de Calavi
        // voit les clients de toute la compagnie (Fifadji + Calavi).
        $clients = $this->login(TestData::VENDEUR_B)->request('GET', '/api/customers')->toArray();
        $nommes = array_column($clients['member'], 'name');
        self::assertContains('Bar Le Campus', $nommes);
        self::assertContains('Maquis Le Bon Coin', $nommes);

        // Mais il ne voit que SON site, et ne peut pas lire le site de Fifadji.
        $sites = $this->login(TestData::VENDEUR_B)->request('GET', '/api/sites')->toArray();
        self::assertSame(['Dépôt Calavi'], array_column($sites['member'], 'name'));
        $this->login(TestData::VENDEUR_B)->request('GET', $this->iri('sites', $this->data->depotA));
        self::assertResponseStatusCodeSame(404);
    }

    public function testStocksEtCatalogue(): void
    {
        $stocksA = $this->login(TestData::GERANT)->request('GET', '/api/site_products')->toArray();
        $beaufort = array_values(array_filter($stocksA['member'], static fn ($s) => 'Beaufort' === $s['name']))[0];
        self::assertSame(412, $beaufort['fullCrates']);

        $stocksB = $this->login(TestData::GERANT_B)->request('GET', '/api/site_products')->toArray();
        $beaufortB = array_values(array_filter($stocksB['member'], static fn ($s) => 'Beaufort' === $s['name']))[0];
        self::assertSame(50, $beaufortB['fullCrates']);

        // Le vendeur voit son catalogue, sans prix d'achat ni stock ; le catalogue générique reste commun.
        $catalogue = $this->login(TestData::VENDEUR_B)->request('GET', '/api/site_products')->toArray();
        self::assertArrayNotHasKey('fullCrates', $catalogue['member'][0]);
        $produits = $this->login(TestData::VENDEUR_B)->request('GET', '/api/products')->toArray();
        self::assertCount(7, $produits['member']);
    }

    public function testUnGerantNeVoitQueLesMembresDeSonSite(): void
    {
        $liste = $this->login(TestData::GERANT)->request('GET', '/api/users')->toArray();
        $tels = array_column($liste['member'], 'phone');
        self::assertContains(TestData::VENDEUR, $tels);
        self::assertNotContains(TestData::VENDEUR_B, $tels);
        self::assertNotContains(TestData::ADMIN, $tels);
    }

    public function testCreationDeCompteParLeGerantEtRestrictions(): void
    {
        $gerant = $this->login(TestData::GERANT);
        $gerant->request('POST', '/api/users', ['json' => ['name' => 'Nouveau', 'phone' => '+22997000099', 'plainPassword' => '4711', 'role' => 'seller']]);
        self::assertResponseStatusCodeSame(201);

        // Un gérant ne crée pas de gérant, ne modifie pas le propriétaire.
        $gerant->request('POST', '/api/users', ['json' => ['name' => 'G', 'phone' => '+22997000098', 'plainPassword' => '4711', 'role' => 'manager']]);
        self::assertResponseStatusCodeSame(403);
        $gerant->request('PATCH', $this->iri('users', $this->data->user(TestData::PROPRIO)), ['json' => ['active' => false], 'headers' => ['content-type' => 'application/merge-patch+json']]);
        self::assertResponseStatusCodeSame(403);

        // Le gérant désactive un vendeur : il ne peut plus se connecter.
        $gerant->request('PATCH', $this->iri('users', $this->data->user(TestData::VENDEUR2)), ['json' => ['active' => false], 'headers' => ['content-type' => 'application/merge-patch+json']]);
        self::assertResponseIsSuccessful();
        static::createClient()->request('POST', '/api/auth/login', ['json' => ['username' => TestData::VENDEUR2, 'password' => TestData::CODE]]);
        self::assertResponseStatusCodeSame(401);

        // Le nouveau compte se connecte avec son code provisoire.
        $this->token('+22997000099', [], '4711');
    }

    public function testRoutesPlateformeInterditesAuxRolesDepot(): void
    {
        $this->login(TestData::PROPRIO)->request('GET', '/api/admin/sites');
        self::assertResponseStatusCodeSame(403);
        $this->login(TestData::GERANT)->request('GET', '/api/support/sites');
        self::assertResponseStatusCodeSame(403);
    }

    public function testIsolationEntreCompagnies(): void
    {
        $admin = $this->login(TestData::ADMIN);
        $admin->request('POST', '/api/admin/companies', ['json' => [
            'name' => 'Deuxième Compagnie',
            'site' => ['name' => 'Dépôt Cotonou Nord'],
            'owner' => ['name' => 'Sossou', 'phone' => '+22996111111', 'code' => '1357'],
        ]]);
        self::assertResponseStatusCodeSame(201);

        // Le propriétaire crée un vendeur dans son site.
        $login = static::createClient()->request('POST', '/api/auth/login', ['json' => ['username' => '+22996111111', 'password' => '1357']])->toArray();
        $proprio = $this->clientAvec($login['token']);
        $this->choisirCode($proprio, '8642');
        $site = $proprio->request('GET', '/api/sites')->toArray()['member'][0];
        $entrer = static::createClient()->request('POST', '/api/auth/refresh', ['json' => ['refresh_token' => $login['refresh_token'], 'site' => $site['id']]]);
        $dansLeSite = $this->clientAvec($entrer->toArray()['token']);
        $dansLeSite->request('POST', '/api/users', ['json' => ['name' => 'Vendeur 2', 'phone' => '+22996111112', 'plainPassword' => '4711', 'role' => 'seller']]);
        self::assertResponseStatusCodeSame(201);

        // Ce vendeur ne voit rien de la première compagnie.
        $vendeur = $this->clientAvec($this->token('+22996111112', [], '4711'));
        $this->choisirCode($vendeur, '9753'); // code provisoire : à remplacer avant tout le reste
        self::assertSame([], $vendeur->request('GET', '/api/customers')->toArray()['member']);
        // Le catalogue générique est commun à la plateforme (point 10) ; le catalogue du site reste isolé.
        self::assertCount(7, $vendeur->request('GET', '/api/products')->toArray()['member']);
        self::assertSame([], $vendeur->request('GET', '/api/site_products')->toArray()['member']);
        self::assertSame(['Dépôt Cotonou Nord'], array_column($vendeur->request('GET', '/api/sites')->toArray()['member'], 'name'));
        $vendeur->request('GET', $this->iri('customers', $this->data->bonCoin));
        self::assertResponseStatusCodeSame(404);
    }
}
