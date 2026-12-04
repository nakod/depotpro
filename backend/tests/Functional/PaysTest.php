<?php

namespace App\Tests\Functional;

use App\Tests\Fixtures\TestData;

/**
 * Multi-pays : liste publique des indicatifs, contrôle des numéros des
 * comptes (pays connu, longueur du numéro national), pays du dépôt.
 */
class PaysTest extends AppApiTestCase
{
    private const PATCH = ['content-type' => 'application/merge-patch+json'];

    public function testLaListeDesPaysEstPubliquePourLEcranDeConnexion(): void
    {
        $r = static::createClient()->request('GET', '/api/countries?active=true', ['headers' => ['accept' => 'application/json']]);
        self::assertResponseIsSuccessful();
        $liste = $r->toArray();
        self::assertSame('BJ', $liste[0]['iso']);
        self::assertSame('229', $liste[0]['dialCode']);
        self::assertSame([8, 10], $liste[0]['lengths']);
        self::assertContains('TG', array_column($liste, 'iso'));

        // Écriture réservée au Super-admin.
        $this->login(TestData::GERANT)->request('POST', '/api/countries', ['json' => ['iso' => 'GA', 'name' => 'Gabon', 'dialCode' => '241', 'lengths' => [8], 'currency' => 'XAF']]);
        self::assertResponseStatusCodeSame(403);
        $this->login(TestData::ADMIN)->request('POST', '/api/countries', ['json' => ['iso' => 'GA', 'name' => 'Gabon', 'dialCode' => '241', 'lengths' => [8], 'currency' => 'XAF']]);
        self::assertResponseStatusCodeSame(201);
    }

    public function testNumeroDeCompteControleParPays(): void
    {
        $gerant = $this->login(TestData::GERANT);
        $compte = fn (string $tel) => $gerant->request('POST', '/api/users', ['json' => ['name' => 'Essai', 'phone' => $tel, 'plainPassword' => '4711', 'role' => 'seller']]);

        $compte('+2299700000');           // Bénin : 9 chiffres, ni 8 ni 10.
        self::assertResponseStatusCodeSame(422);
        $compte('+99912345678');          // Indicatif inconnu.
        self::assertResponseStatusCodeSame(422);
        $compte('+2290197000123');        // Bénin, nouveau format à 10 chiffres.
        self::assertResponseStatusCodeSame(201);
        $compte('+22890112233');          // Togo, 8 chiffres.
        self::assertResponseStatusCodeSame(201);

        $this->token('+2290197000123', [], '4711');
    }

    public function testUnPaysDesactiveGardeSesComptesValides(): void
    {
        $this->em()->getConnection()->executeStatement("UPDATE dp_country SET active = 0 WHERE iso = 'BJ'");
        $liste = static::createClient()->request('GET', '/api/countries?active=true', ['headers' => ['accept' => 'application/json']])->toArray();
        self::assertNotContains('BJ', array_column($liste, 'iso'));

        // Le gérant suspend toujours un vendeur béninois existant.
        $this->login(TestData::GERANT)->request('PATCH', $this->iri('users', $this->data->users[TestData::VENDEUR2]), ['json' => ['active' => false], 'headers' => self::PATCH]);
        self::assertResponseIsSuccessful();
    }

    public function testLaCompagniePrendLePaysDuNumeroDuProprietaire(): void
    {
        $admin = $this->login(TestData::ADMIN);
        $admin->request('POST', '/api/admin/companies', ['json' => [
            'name' => 'Lomé Boissons', 'site' => ['name' => 'Dépôt Lomé'],
            'owner' => ['name' => 'Mensah', 'phone' => '+22891234567', 'code' => '1357'],
        ]]);
        self::assertResponseStatusCodeSame(201);
        $site = $admin->request('GET', '/api/admin/sites?q=Lomé')->toArray()['member'][0];
        self::assertSame('TG', $site['countryIso']);

        $admin->request('POST', '/api/admin/companies', ['json' => [
            'name' => 'X Boissons', 'site' => ['name' => 'Dépôt X'],
            'owner' => ['name' => 'X', 'phone' => '+228912', 'code' => '1357'],
        ]]);
        self::assertResponseStatusCodeSame(422);

        // Le site du gérant expose son pays pour préremplir l'indicatif.
        $me = $this->login(TestData::GERANT)->request('GET', '/api/me')->toArray();
        self::assertSame('BJ', $me['activeSite']['countryIso']);
    }
}
