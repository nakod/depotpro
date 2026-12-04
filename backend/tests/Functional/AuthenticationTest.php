<?php

namespace App\Tests\Functional;

use App\Tests\Fixtures\TestData;

/**
 * Lot 1 : connexion par code, renouvellement, changement de dépôt, appareil,
 * code provisoire, code oublié, session de 4 heures.
 */
class AuthenticationTest extends AppApiTestCase
{
    private const PATCH = ['content-type' => 'application/merge-patch+json'];

    public function testChaqueRoleSeConnecteEtMeRenvoieSonRole(): void
    {
        $attendus = [
            TestData::ADMIN => 'ROLE_SUPER_ADMIN',
            TestData::SUPPORT => 'ROLE_IMPERSONATOR',
            TestData::PROPRIO => 'ROLE_OWNER',
            TestData::GERANT => 'ROLE_MANAGER',
            TestData::VENDEUR => 'ROLE_SELLER',
            TestData::MAGASINIER => 'ROLE_STOREKEEPER',
        ];
        foreach ($attendus as $tel => $role) {
            $me = $this->login($tel)->request('GET', '/api/me')->toArray();
            self::assertContains($role, $me['roles'], $tel);
        }
    }

    public function testConnexionAuFormatLocalEtDepotDansLaReponse(): void
    {
        $r = static::createClient()->request('POST', '/api/auth/login', ['json' => ['username' => '97 00 00 03', 'password' => TestData::CODE]]);
        self::assertResponseIsSuccessful();
        $data = $r->toArray();
        self::assertSame('Dépôt Fifadji', $data['site']['name']);
        self::assertArrayHasKey('refresh_token', $data);
        self::assertContains('ROLE_SELLER', $data['roles']);
    }

    public function testMauvaisMotDePasseRefuse(): void
    {
        static::createClient()->request('POST', '/api/auth/login', ['json' => ['username' => TestData::VENDEUR, 'password' => 'faux']]);
        self::assertResponseStatusCodeSame(401);
    }

    public function testCinqEchecsBloquentLaConnexion(): void
    {
        for ($i = 0; $i < 5; ++$i) {
            static::createClient()->request('POST', '/api/auth/login', ['json' => ['username' => TestData::VENDEUR, 'password' => 'faux']]);
        }
        static::createClient()->request('POST', '/api/auth/login', ['json' => ['username' => TestData::VENDEUR, 'password' => TestData::CODE]]);
        self::assertResponseStatusCodeSame(401);
    }

    public function testRenouvellementEtChangementDeDepot(): void
    {
        $login = static::createClient()->request('POST', '/api/auth/login', ['json' => ['username' => TestData::PROPRIO, 'password' => TestData::CODE]])->toArray();
        // OWNER : arrive sur « tous les sites » (site vide).
        self::assertArrayHasKey('company', $login);
        self::assertNull($login['site']);

        $autre = $this->data->depotB;
        $refresh = static::createClient()->request('POST', '/api/auth/refresh', ['json' => ['refresh_token' => $login['refresh_token'], 'site' => $autre->getId()->toRfc4122()]]);
        self::assertResponseIsSuccessful();
        $data = $refresh->toArray();
        self::assertSame($autre->getId()->toRfc4122(), $data['site']['id']);
        $me = $this->clientAvec($data['token'])->request('GET', '/api/me')->toArray();
        self::assertSame($autre->getName(), $me['activeSite']['name']);
        self::assertCount(2, $me['sites']);

        // Jeton à usage unique.
        static::createClient()->request('POST', '/api/auth/refresh', ['json' => ['refresh_token' => $login['refresh_token']]]);
        self::assertResponseStatusCodeSame(401);
    }

    public function testDepotNonMembreRefuse(): void
    {
        static::createClient()->request('POST', '/api/auth/login', ['json' => ['username' => TestData::VENDEUR, 'password' => TestData::CODE, 'site' => $this->data->depotB->getId()->toRfc4122()]]);
        self::assertResponseStatusCodeSame(403);
    }

    public function testAppareilDesactiveRefuse(): void
    {
        static::createClient()->request('POST', '/api/auth/login', ['json' => ['username' => TestData::VENDEUR, 'password' => TestData::CODE, 'device' => TestData::APPAREIL_INACTIF]]);
        self::assertResponseStatusCodeSame(403);

        // Un appareil désactivé après la connexion : le jeton n'est plus accepté.
        $token = $this->token(TestData::VENDEUR, ['device' => TestData::CAISSE]);
        $this->em()->getConnection()->executeStatement('UPDATE dp_device SET active = 0 WHERE ticket_prefix = ?', ['C1']);
        $this->clientAvec($token)->request('GET', '/api/me');
        self::assertResponseStatusCodeSame(401);
    }

    public function testMeAvecAppareil(): void
    {
        $me = $this->login(TestData::VENDEUR, ['device' => TestData::CAISSE])->request('GET', '/api/me')->toArray();
        self::assertSame('C1', $me['device']['ticketPrefix']);
        self::assertTrue($me['pinSet']);
        self::assertFalse($me['mustChangePassword']);
        self::assertArrayNotHasKey('password', $me);
        self::assertArrayNotHasKey('pinHash', $me);
    }

    public function testLeCodeSertAussiAuDeverrouillageHorsLigne(): void
    {
        $client = $this->login(TestData::VENDEUR);
        foreach (['12', '12345', 'abcd', '1111', '1234', '9876'] as $mauvais) {
            $client->request('PATCH', '/api/me/password', ['json' => ['oldSecret' => TestData::CODE, 'newSecret' => $mauvais], 'headers' => self::PATCH]);
            self::assertResponseStatusCodeSame(422, $mauvais);
        }
        $client->request('PATCH', '/api/me/password', ['json' => ['oldSecret' => '0000', 'newSecret' => '7391'], 'headers' => self::PATCH]);
        self::assertResponseStatusCodeSame(422);
        $this->choisirCode($client, '7391', TestData::CODE);

        $liste = $client->request('GET', '/api/devices/'.TestData::CAISSE.'/users')->toArray();
        $moi = array_values(array_filter($liste['users'], static fn ($u) => TestData::VENDEUR === $u['phone']))[0];
        self::assertTrue(password_verify('7391', $moi['pin']));
        self::assertNotContains(TestData::VENDEUR_B, array_column($liste['users'], 'phone'));
        $this->token(TestData::VENDEUR, [], '7391');
    }

    public function testPremiereConnexionImposeLeChoixDuCode(): void
    {
        $this->em()->getConnection()->executeStatement('UPDATE dp_user SET must_change_password = 1 WHERE phone = ?', [TestData::VENDEUR]);
        $login = static::createClient()->request('POST', '/api/auth/login', ['json' => ['username' => TestData::VENDEUR, 'password' => TestData::CODE]])->toArray();
        self::assertTrue($login['mustChangePassword']);
        $client = $this->clientAvec($login['token']);

        // Rien d'autre que /me tant que le code provisoire n'est pas remplacé.
        $client->request('GET', '/api/me');
        self::assertResponseIsSuccessful();
        $client->request('GET', '/api/products');
        self::assertResponseStatusCodeSame(403);

        // L'ancien code n'est pas redemandé ; il ne peut pas être repris.
        $client->request('PATCH', '/api/me/password', ['json' => ['newSecret' => TestData::CODE], 'headers' => self::PATCH]);
        self::assertResponseStatusCodeSame(422);
        $this->choisirCode($client, '7391');

        $client->request('GET', '/api/products');
        self::assertResponseIsSuccessful();
        $relogin = static::createClient()->request('POST', '/api/auth/login', ['json' => ['username' => TestData::VENDEUR, 'password' => '7391']])->toArray();
        self::assertFalse($relogin['mustChangePassword']);
    }

    public function testCodeOublieDemandeVisibleParLeGerantQuiReinitialise(): void
    {
        $r = static::createClient()->request('POST', '/api/auth/forgot-code', ['json' => ['identifier' => '97 00 00 03']]);
        self::assertResponseStatusCodeSame(202);
        $message = $r->toArray()['message'];
        // Un compte inconnu reçoit exactement la même réponse.
        $inconnu = static::createClient()->request('POST', '/api/auth/forgot-code', ['json' => ['identifier' => '+22997999999']]);
        self::assertResponseStatusCodeSame(202);
        self::assertSame($message, $inconnu->toArray()['message']);

        self::assertSame(1, $this->compter('dp_alert', "type = 'code_request'"));
        // Session ouverte du vendeur avant la réinitialisation.
        $oldValues = static::createClient()->request('POST', '/api/auth/login', ['json' => ['username' => TestData::VENDEUR, 'password' => TestData::CODE]])->toArray();
        $vendeur = $this->data->users[TestData::VENDEUR];
        $gerant = $this->login(TestData::GERANT);
        $membres = $gerant->request('GET', '/api/memberships')->toArray()['member'];
        $line = array_values(array_filter($membres, static fn ($m) => TestData::VENDEUR === $m['user']['phone']))[0];
        self::assertNotNull($line['user']['codeRequestedAt'] ?? null);

        $gerant->request('PATCH', $this->iri('users', $vendeur), ['json' => ['plainPassword' => '12'], 'headers' => self::PATCH]);
        self::assertResponseStatusCodeSame(422);
        $gerant->request('PATCH', $this->iri('users', $vendeur), ['json' => ['plainPassword' => '4826'], 'headers' => self::PATCH]);
        self::assertResponseIsSuccessful();

        $row = $this->em()->getConnection()->fetchAssociative('SELECT must_change_password, pin_hash, code_requested_at FROM dp_user WHERE phone = ?', [TestData::VENDEUR]);
        self::assertSame(1, (int) $row['must_change_password']);
        self::assertNull($row['pin_hash']);
        self::assertNull($row['code_requested_at']);

        // L'ancien code ne vaut plus, la session ouverte ne se renouvelle plus.
        static::createClient()->request('POST', '/api/auth/login', ['json' => ['username' => TestData::VENDEUR, 'password' => TestData::CODE]]);
        self::assertResponseStatusCodeSame(401);
        static::createClient()->request('POST', '/api/auth/refresh', ['json' => ['refresh_token' => $oldValues['refresh_token']]]);
        self::assertResponseStatusCodeSame(401);
        $login = static::createClient()->request('POST', '/api/auth/login', ['json' => ['username' => TestData::VENDEUR, 'password' => '4826']])->toArray();
        self::assertTrue($login['mustChangePassword']);
    }

    public function testQuiPeutReinitialiserUnCode(): void
    {
        $proprio = $this->data->users[TestData::PROPRIO];
        $gerant = $this->login(TestData::GERANT);
        // Un gérant ne touche pas au propriétaire, ni à son propre code par cette voie.
        $gerant->request('PATCH', $this->iri('users', $proprio), ['json' => ['plainPassword' => '4826'], 'headers' => self::PATCH]);
        self::assertResponseStatusCodeSame(403);
        $gerant->request('PATCH', $this->iri('users', $this->data->users[TestData::GERANT]), ['json' => ['plainPassword' => '4826'], 'headers' => self::PATCH]);
        self::assertResponseStatusCodeSame(422);

        // Le Super-admin voit les demandes en attente et réinitialise le propriétaire.
        static::createClient()->request('POST', '/api/auth/forgot-code', ['json' => ['identifier' => TestData::PROPRIO]]);
        $admin = $this->login(TestData::ADMIN);
        $demandes = $admin->request('GET', '/api/admin/users?codeRequested=true')->toArray()['member'];
        self::assertSame([TestData::PROPRIO], array_column($demandes, 'phone'));
        $admin->request('PATCH', '/api/admin/users/'.$proprio->getId()->toRfc4122(), ['json' => ['plainPassword' => '4826'], 'headers' => self::PATCH]);
        self::assertResponseIsSuccessful();
        self::assertSame([], $admin->request('GET', '/api/admin/users?codeRequested=true')->toArray()['member']);

        // Un compte plateforme garde un mot de passe de 8 caractères.
        $admin->request('POST', '/api/admin/users', ['json' => ['name' => 'Agent', 'phone' => '+22990000019', 'plainPassword' => '4826', 'roles' => ['ROLE_IMPERSONATOR']]]);
        self::assertResponseStatusCodeSame(422);
    }

    public function testSessionDeQuatreHeuresFixes(): void
    {
        $login = static::createClient()->request('POST', '/api/auth/login', ['json' => ['username' => TestData::VENDEUR, 'password' => TestData::CODE]])->toArray();
        $fin = (int) $this->em()->getConnection()->fetchOne('SELECT UNIX_TIMESTAMP(MAX(valid)) FROM dp_refresh_token');
        self::assertEqualsWithDelta(time() + 4 * 3600, $fin, 120);

        // Le renouvellement ne prolonge pas la session.
        $this->em()->getConnection()->executeStatement('UPDATE dp_refresh_token SET valid = DATE_ADD(NOW(), INTERVAL 30 MINUTE)');
        static::createClient()->request('POST', '/api/auth/refresh', ['json' => ['refresh_token' => $login['refresh_token']]]);
        self::assertResponseIsSuccessful();
        $fin = (int) $this->em()->getConnection()->fetchOne('SELECT UNIX_TIMESTAMP(MAX(valid)) FROM dp_refresh_token');
        self::assertLessThanOrEqual(time() + 31 * 60, $fin);
    }

    public function testEnregistrementAppareilParLeGerant(): void
    {
        $id = '01938a00-0000-7000-8000-0000000000aa';
        $gerant = $this->login(TestData::GERANT);
        $r = $gerant->request('POST', '/api/devices', ['json' => ['identifier' => $id, 'label' => 'Caisse 2', 'ticketPrefix' => 'c2']]);
        self::assertResponseStatusCodeSame(201);
        self::assertSame('/api/devices/'.$id, $r->toArray()['@id']);
        self::assertSame('C2', $r->toArray()['ticketPrefix']);

        $this->login(TestData::VENDEUR)->request('POST', '/api/devices', ['json' => ['label' => 'X', 'ticketPrefix' => 'X1']]);
        self::assertResponseStatusCodeSame(403);
    }
}
