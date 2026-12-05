<?php

namespace App\Tests\Functional;

use App\Tests\Fixtures\TestData;

/**
 * Lot 13 : back-office Super-admin, abonnements, modules, audit.
 */
class AdminTest extends AppApiTestCase
{
    public function testNouvelleCompagnieEtSesSitesUtilisables(): void
    {
        $admin = $this->login(TestData::ADMIN);
        $r = $admin->request('POST', '/api/admin/companies', ['json' => [
            'name' => 'Porto-Novo Boissons',
            'legalId' => '3202399999999',
            'site' => ['name' => 'Dépôt Porto-Novo', 'city' => 'Porto-Novo', 'crateDeposit' => 3500],
            'owner' => ['name' => 'Sossa', 'firstName' => 'Jean', 'phone' => '97 11 11 11', 'code' => '1357'],
        ]]);
        self::assertResponseStatusCodeSame(201);
        self::assertSame('Porto-Novo Boissons', $r->toArray()['name']);

        // L'essai autorise un site : le Super-admin passe l'abonnement à 2 sites avant d'ajouter.
        $this->em()->getConnection()->executeStatement('UPDATE dp_subscription SET sites_allowed = 2 WHERE company_id = (SELECT id FROM dp_company WHERE name = ?)', ['Porto-Novo Boissons']);
        // Le Super-admin ajoute un site à la compagnie.
        $admin->request('POST', '/api/admin/sites', ['json' => [
            'name' => 'Dépôt Parakou', 'city' => 'Parakou', 'company' => $r->toArray()['@id'],
        ]]);
        self::assertResponseStatusCodeSame(201);
        $abos = $admin->request('GET', '/api/admin/subscriptions')->toArray()['member'];
        self::assertCount(1, $abos);

        $login = static::createClient()->request('POST', '/api/auth/login', ['json' => ['username' => '+22997111111', 'password' => '1357']])->toArray();
        self::assertSame('Porto-Novo Boissons', $login['company']['name']);
        self::assertNull($login['site']);
        self::assertTrue($login['mustChangePassword']);
        self::assertContains('ROLE_OWNER', $login['roles']);

        // Première connexion : il choisit son code avant tout le reste.
        $proprio = $this->clientAvec($login['token']);
        $this->choisirCode($proprio, '8642');

        // Le propriétaire voit ses sites, entre dans Porto-Novo et crée un gérant.
        $sites = $proprio->request('GET', '/api/sites')->toArray()['member'];
        self::assertSame(['Dépôt Parakou', 'Dépôt Porto-Novo'], array_column($sites, 'name'));
        $portoNovo = array_values(array_filter($sites, static fn ($s) => 'Dépôt Porto-Novo' === $s['name']))[0];

        $entrer = static::createClient()->request('POST', '/api/auth/refresh', ['json' => ['refresh_token' => $login['refresh_token'], 'site' => $portoNovo['id']]]);
        self::assertResponseIsSuccessful();
        $dansLeSite = $this->clientAvec($entrer->toArray()['token']);
        $dansLeSite->request('POST', '/api/users', ['json' => ['name' => 'Gérant PN', 'phone' => '+22997111112', 'plainPassword' => '4711', 'role' => 'manager']]);
        self::assertResponseStatusCodeSame(201);
        $dansLeSite->request('POST', '/api/site_products', ['json' => [
            'newProduct' => ['name' => 'Castel local', 'format' => '65 cl · casier 12', 'category' => $this->iri('categories', $this->data->categories['beer'])],
            'purchasePrice' => 6400, 'salePrice' => 7100,
        ]]);
        self::assertResponseStatusCodeSame(201);
    }

    public function testCompagnieCreeeAvecSonSiteEtLeCodeParDefaut(): void
    {
        // Modèle Nassina : un seul formulaire, le site est déduit de la compagnie.
        $admin = $this->login(TestData::ADMIN);
        $r = $admin->request('POST', '/api/admin/companies', ['json' => [
            'name' => 'Ouidah Boissons',
            'site' => ['city' => 'Ouidah', 'district' => 'Zoungbodji'],
            'owner' => ['name' => 'Houénou', 'firstName' => 'Paul', 'phone' => '97 22 22 22'],
        ]]);
        self::assertResponseStatusCodeSame(201);
        $site = $this->em()->getConnection()->fetchAssociative('SELECT s.name, s.city, s.phone FROM dp_site s JOIN dp_company c ON c.id = s.company_id WHERE c.name = ?', ['Ouidah Boissons']);
        self::assertSame(['name' => 'Ouidah Boissons - Zoungbodji', 'city' => 'Ouidah', 'phone' => '+22997222222'], $site);
        self::assertSame('+22997222222', $r->toArray()['phone']);
        // Abonnement d'essai de 3 mois.
        $fin = $this->em()->getConnection()->fetchOne('SELECT sub.ends_at FROM dp_subscription sub JOIN dp_company c ON c.id = sub.company_id WHERE c.name = ?', ['Ouidah Boissons']);
        self::assertSame((new \DateTimeImmutable('today +3 months'))->format('Y-m-d'), substr((string) $fin, 0, 10));

        // Propriétaire et nouveau compte : code provisoire par défaut.
        $login = static::createClient()->request('POST', '/api/auth/login', ['json' => ['username' => '+22997222222', 'password' => '2508']])->toArray();
        self::assertTrue($login['mustChangePassword']);
        $this->login(TestData::GERANT)->request('POST', '/api/users', ['json' => ['name' => 'Sans code', 'phone' => '+22997222223', 'role' => 'seller']]);
        self::assertResponseStatusCodeSame(201);
        $this->token('+22997222223', [], '2508');
    }

    public function testCatalogueCommunSansDoublon(): void
    {
        $admin = $this->login(TestData::ADMIN);
        $admin->request('POST', '/api/products', ['json' => ['name' => 'Flag', 'format' => '65 cl · casier 12', 'category' => $this->iri('categories', $this->data->categories['beer'])]]);
        self::assertResponseStatusCodeSame(201);
        $admin->request('POST', '/api/products', ['json' => ['name' => 'flag', 'format' => '65 cl · casier 12', 'category' => $this->iri('categories', $this->data->categories['beer'])]]);
        self::assertResponseStatusCodeSame(422);
        // Même nom, autre format : accepté.
        $admin->request('POST', '/api/products', ['json' => ['name' => 'Flag', 'format' => '33 cl · casier 24', 'category' => $this->iri('categories', $this->data->categories['beer'])]]);
        self::assertResponseStatusCodeSame(201);
    }

    public function testSuspensionDuDepot(): void
    {
        $admin = $this->login(TestData::ADMIN);
        $admin->request('PATCH', $this->iri('admin/sites', $this->data->depotB), ['json' => ['status' => 'suspended'], 'headers' => ['content-type' => 'application/merge-patch+json']]);
        self::assertResponseIsSuccessful();
        $login = static::createClient()->request('POST', '/api/auth/login', ['json' => ['username' => TestData::VENDEUR_B, 'password' => TestData::CODE]])->toArray();
        self::assertNull($login['site']);
    }

    public function testModuleNonSouscritRefuse(): void
    {
        $admin = $this->login(TestData::ADMIN);
        $admin->request('POST', '/api/admin/subscriptions', ['json' => ['company' => $this->iri('companies', $this->data->company), 'plan' => 'essential', 'status' => 'active']]);
        self::assertResponseStatusCodeSame(201);
        $this->login(TestData::MAGASINIER)->request('GET', '/api/purchase_receipts');
        self::assertResponseStatusCodeSame(403);
        self::assertStringContainsString('Essentiel', $this->getClient()->getResponse()->getContent(false));
        $this->login(TestData::VENDEUR)->request('GET', '/api/products');
        self::assertResponseIsSuccessful();
    }

    public function testAppareilsEtSynchroEtAudit(): void
    {
        $admin = $this->login(TestData::ADMIN);
        self::assertCount(2, $admin->request('GET', '/api/admin/devices')->toArray()['member']);
        $admin->request('PATCH', '/api/admin/devices/'.TestData::CAISSE, ['json' => ['active' => false], 'headers' => ['content-type' => 'application/merge-patch+json']]);
        self::assertResponseIsSuccessful();
        $admin->request('GET', '/api/admin/sync');
        self::assertResponseIsSuccessful();

        $this->login(TestData::GERANT)->request('PATCH', $this->siteProduct('Castel'), ['json' => ['purchasePrice' => 6500, 'salePrice' => 7500], 'headers' => ['content-type' => 'application/merge-patch+json']]);
        $audit = $this->login(TestData::PROPRIO, ['site' => $this->data->depotA->getId()->toRfc4122()])->request('GET', '/api/audit_logs?action=price.update')->toArray()['member'];
        self::assertCount(1, $audit);
        self::assertEquals(['purchasePrice' => 6450, 'salePrice' => 7200], $audit[0]['oldValues']);
        self::assertCount(0, $this->login(TestData::PROPRIO, ['site' => $this->data->depotB->getId()->toRfc4122()])->request('GET', '/api/audit_logs?action=price.update')->toArray()['member']);
        $this->login(TestData::GERANT)->request('GET', '/api/audit_logs');
        self::assertResponseStatusCodeSame(403);
    }

    public function testComptesPlateforme(): void
    {
        $admin = $this->login(TestData::ADMIN);
        $r = $admin->request('POST', '/api/admin/users', ['json' => ['name' => 'Agent', 'firstName' => 'Nouvel', 'phone' => '+22990000009', 'plainPassword' => 'support-2026', 'roles' => ['ROLE_IMPERSONATOR']]]);
        self::assertResponseStatusCodeSame(201);
        self::assertTrue($r->toArray()['platform']);
        $liste = $admin->request('GET', '/api/admin/users?platform=true')->toArray()['member'];
        self::assertCount(4, $liste);
        $admin->request('POST', '/api/admin/support_assignments', ['json' => ['user' => $r->toArray()['@id'], 'site' => $this->iri('sites', $this->data->depotB)]]);
        self::assertResponseStatusCodeSame(201);

        // Le nouvel agent voit le dépôt B qui lui est confié.
        $agent = $this->clientAvec($this->token('+22990000009', ['platform' => true], 'support-2026'));
        $this->choisirCode($agent, 'support-definitif');
        $sites = $agent->request('GET', '/api/support/sites')->toArray();
        self::assertSame(['Dépôt Calavi'], array_column($sites, 'name'));
        $this->login(TestData::PROPRIO)->request('GET', '/api/admin/users');
        self::assertResponseStatusCodeSame(403);
    }

    public function testMeExposeLEmpreinteDuPinHorsImpersonation(): void
    {
        $me = $this->login(TestData::VENDEUR)->request('GET', '/api/me')->toArray();
        self::assertTrue(password_verify(TestData::CODE, $me['pinDigest']));
        $imp = $this->login(TestData::SUPPORT)->request('POST', '/api/support/impersonations', ['json' => ['target' => $this->data->user(TestData::VENDEUR)->getId()->toRfc4122(), 'reason' => 'Ticket 999']])->toArray();
        $vu = $this->clientAvec($imp['token'])->request('GET', '/api/me')->toArray();
        self::assertNull($vu['pinDigest']);
    }
}
