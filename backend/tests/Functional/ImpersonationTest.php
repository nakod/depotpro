<?php

namespace App\Tests\Functional;

use App\Tests\Fixtures\TestData;

/**
 * Lot 2 : « se connecter en tant que », tracé et borné.
 */
class ImpersonationTest extends AppApiTestCase
{
    private function demarrer(string $qui, string $target, bool $entry = false, string $reason = 'Ticket #1234 : écran caisse'): array
    {
        $r = $this->login($qui)->request('POST', '/api/support/impersonations', ['json' => [
            'target' => $this->data->user($target)->getId()->toRfc4122(), 'reason' => $reason, 'entry' => $entry,
        ]]);

        return ['status' => $r->getStatusCode(), 'data' => $r->toArray(false)];
    }

    public function testSupportOuvreLEspaceDUneVendeuseEnLectureSeule(): void
    {
        $r = $this->demarrer(TestData::SUPPORT, TestData::VENDEUR);
        self::assertSame(201, $r['status']);
        self::assertFalse($r['data']['writeAllowed']);
        $imp = $this->clientAvec($r['data']['token']);

        $me = $imp->request('GET', '/api/me')->toArray();
        self::assertSame(TestData::VENDEUR, $me['phone']);
        self::assertSame('Test Support', $me['currentImpersonation']['impersonator']);
        self::assertContains('ROLE_SELLER', $me['roles']);
        self::assertNotContains('ROLE_IMPERSONATOR', $me['roles']);

        // Lecture : oui. Écriture : 403.
        $imp->request('GET', '/api/products');
        self::assertResponseIsSuccessful();
        $imp->request('POST', '/api/sales', ['json' => $this->venteMaquette()]);
        self::assertResponseStatusCodeSame(403);
        $imp->request('POST', '/api/sync', ['json' => ['operations' => []]]);
        self::assertResponseStatusCodeSame(403);
        $imp->request('PATCH', '/api/me/password', ['json' => ['oldSecret' => TestData::CODE, 'newSecret' => '7391'], 'headers' => ['content-type' => 'application/merge-patch+json']]);
        self::assertResponseStatusCodeSame(403);
        $imp->request('GET', '/api/devices/'.TestData::CAISSE.'/users');
        self::assertResponseStatusCodeSame(403);
        self::assertSame(0, $this->compter('dp_sale'));

        // La session apparaît dans le journal du propriétaire.
        $journal = $this->login(TestData::PROPRIO, ['site' => $this->data->depotA->getId()->toRfc4122()])->request('GET', '/api/impersonations')->toArray();
        self::assertCount(1, $journal['member']);
        self::assertSame('Ticket #1234 : écran caisse', $journal['member'][0]['reason']);
        self::assertSame(1, $this->compter('dp_audit_log', "action = 'impersonation.start'"));
    }

    public function testFinDeSessionInvalideLeJeton(): void
    {
        $r = $this->demarrer(TestData::SUPPORT, TestData::VENDEUR);
        $imp = $this->clientAvec($r['data']['token']);
        $imp->request('DELETE', '/api/support/impersonations/'.$r['data']['id']);
        self::assertResponseStatusCodeSame(204);
        $this->clientAvec($r['data']['token'])->request('GET', '/api/me');
        self::assertResponseStatusCodeSame(401);
        self::assertSame(1, $this->compter('dp_audit_log', "action = 'impersonation.end'"));
    }

    public function testJetonExpireApres30Minutes(): void
    {
        $r = $this->demarrer(TestData::SUPPORT, TestData::VENDEUR);
        $payload = json_decode(base64_decode(strtr(explode('.', $r['data']['token'])[1], '-_', '+/')), true);
        self::assertEqualsWithDelta(1800, $payload['exp'] - $payload['iat'], 5);
        self::assertArrayHasKey('impersonator', $payload);
        self::assertArrayNotHasKey('refresh_token', $r['data']);

        $this->em()->getConnection()->executeStatement('UPDATE dp_impersonation_session SET expires_at = ?', [(new \DateTimeImmutable('-1 minute'))->format('Y-m-d H:i:s')]);
        $this->clientAvec($r['data']['token'])->request('GET', '/api/me');
        self::assertResponseStatusCodeSame(401);
    }

    public function testGardeFous(): void
    {
        // Support hors de ses dépôts.
        self::assertSame(403, $this->demarrer(TestData::SUPPORT, TestData::VENDEUR_B)['status']);
        // Cible plateforme.
        self::assertSame(403, $this->demarrer(TestData::SUPPORT, TestData::ADMIN)['status']);
        // Écriture : refusée au Support (voir docs/ameliorations.md).
        self::assertSame(403, $this->demarrer(TestData::SUPPORT, TestData::VENDEUR, true)['status']);
        // Motif obligatoire.
        self::assertSame(422, $this->demarrer(TestData::SUPPORT, TestData::VENDEUR, false, '')['status']);
        // Un rôle dépôt ne peut pas impersonner.
        self::assertSame(403, $this->demarrer(TestData::GERANT, TestData::VENDEUR)['status']);
    }

    public function testSeulLeSupportSeConnecteEnTantQue(): void
    {
        // Le Super-admin n'hérite plus du Support : ni recherche, ni intervention.
        self::assertSame(403, $this->demarrer(TestData::ADMIN, TestData::VENDEUR)['status']);
        self::assertSame(403, $this->demarrer(TestData::ADMIN, TestData::VENDEUR, true)['status']);
        $admin = $this->login(TestData::ADMIN);
        $admin->request('GET', '/api/support/companies');
        self::assertResponseStatusCodeSame(403);

        // Une intervention du Support reste visible du Super-admin (lecture), avec le diagnostic.
        $r = $this->demarrer(TestData::SUPPORT, TestData::VENDEUR);
        self::assertSame(201, $r['status']);
        $imp = $this->clientAvec($r['data']['token']);
        $imp->request('POST', '/api/support/impersonations', ['json' => ['target' => $this->data->user(TestData::GERANT)->getId()->toRfc4122(), 'reason' => 'imbrication']]);
        self::assertResponseStatusCodeSame(403);
        // Nouveau client : les assertions portent sur le dernier client créé.
        $admin = $this->login(TestData::ADMIN);
        self::assertCount(1, $admin->request('GET', '/api/admin/impersonations')->toArray()['member']);
        $admin->request('GET', '/api/support/sites/'.$this->data->depotA->getId()->toRfc4122().'/diagnostic');
        self::assertResponseIsSuccessful();
    }

    public function testRechercheSupportLimiteeASesDepots(): void
    {
        $support = $this->login(TestData::SUPPORT);
        // Étape 1 : la compagnie (celle dont un site lui est confié), puis ses sites.
        $compagnies = $support->request('GET', '/api/support/companies')->toArray();
        self::assertSame(['DepotPro Test'], array_column($compagnies, 'name'));
        $deLaCompagnie = $support->request('GET', '/api/support/sites', ['query' => ['company' => $compagnies[0]['id']]])->toArray();
        self::assertSame(['Dépôt Fifadji'], array_column($deLaCompagnie, 'name'));
        $sites = $support->request('GET', '/api/support/sites')->toArray();
        self::assertSame(['Dépôt Fifadji'], array_column($sites, 'name'));
        $users = $support->request('GET', '/api/support/sites/'.$this->data->depotA->getId()->toRfc4122().'/users')->toArray();
        self::assertContains(TestData::VENDEUR, array_column($users, 'phone'));
        $support->request('GET', '/api/support/sites/'.$this->data->depotB->getId()->toRfc4122().'/users');
        self::assertResponseStatusCodeSame(403);
        $diag = $support->request('GET', '/api/support/sites/'.$this->data->depotA->getId()->toRfc4122().'/diagnostic')->toArray();
        self::assertCount(2, $diag['devices']);

    }
}
