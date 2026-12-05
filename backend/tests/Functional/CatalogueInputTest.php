<?php

namespace App\Tests\Functional;

use App\Tests\Fixtures\TestData;
use Symfony\Bundle\FrameworkBundle\Console\Application;
use Symfony\Component\Console\Tester\CommandTester;
use Symfony\Component\Uid\Uuid;

/**
 * Lot 1 : entrées produit / siteProduct, synchronisation, visibilité et cache.
 */
class CatalogueInputTest extends AppApiTestCase
{
    public function testVenteReceptionInventaireCasseAvecSiteProductOuProductOuAucun(): void
    {
        $vendeur = $this->login(TestData::VENDEUR);
        $this->ouvrirCaisse($vendeur);
        $vendeur->request('POST', '/api/sales', ['json' => [
            'lines' => [['siteProduct' => $this->siteProduct('Beaufort'), 'quantity' => 1]],
            'returnedEmpty' => 1,
            'paymentMethod' => 'cash',
        ]]);
        self::assertResponseStatusCodeSame(201);
        $vendeur->request('POST', '/api/sales', ['json' => [
            'lines' => [['product' => $this->product('Beaufort'), 'quantity' => 1]],
            'returnedEmpty' => 1,
            'paymentMethod' => 'cash',
        ]]);
        self::assertResponseStatusCodeSame(201);
        $vendeur->request('POST', '/api/sales', ['json' => [
            'lines' => [['quantity' => 1]],
            'paymentMethod' => 'cash',
        ]]);
        self::assertResponseStatusCodeSame(422);

        $magasinier = $this->login(TestData::MAGASINIER);
        $magasinier->request('POST', '/api/purchase_receipts', ['json' => [
            'lines' => [['siteProduct' => $this->siteProduct('Castel'), 'quantity' => 2]],
        ]]);
        self::assertResponseStatusCodeSame(201);
        $magasinier->request('POST', '/api/purchase_receipts', ['json' => [
            'lines' => [['product' => $this->product('Castel'), 'quantity' => 2]],
        ]]);
        self::assertResponseStatusCodeSame(201);
        $magasinier->request('POST', '/api/purchase_receipts', ['json' => [
            'lines' => [['quantity' => 2]],
        ]]);
        self::assertResponseStatusCodeSame(422);

        $magasinier->request('POST', '/api/stock_counts', ['json' => [
            'lines' => [['siteProduct' => $this->siteProduct('Guinness'), 'quantity' => 184, 'emptyCrates' => 61]],
        ]]);
        self::assertResponseStatusCodeSame(201);
        $magasinier->request('POST', '/api/stock_counts', ['json' => [
            'lines' => [['product' => $this->product('Guinness'), 'quantity' => 184, 'emptyCrates' => 61]],
        ]]);
        self::assertResponseStatusCodeSame(201);
        $magasinier->request('POST', '/api/stock_counts', ['json' => [
            'lines' => [['quantity' => 184, 'emptyCrates' => 61]],
        ]]);
        self::assertResponseStatusCodeSame(422);

        $magasinier->request('POST', '/api/breakages', ['json' => ['siteProduct' => $this->siteProduct('Coca-Cola'), 'fullCrates' => 1, 'reason' => 'Chute']]);
        self::assertResponseStatusCodeSame(201);
        $magasinier->request('POST', '/api/breakages', ['json' => ['product' => $this->product('Coca-Cola'), 'fullCrates' => 1, 'reason' => 'Chute']]);
        self::assertResponseStatusCodeSame(201);
        $magasinier->request('POST', '/api/breakages', ['json' => ['fullCrates' => 1, 'reason' => 'Chute']]);
        self::assertResponseStatusCodeSame(422);
    }

    public function testSyncAvecSiteProductSeulEtSansProduit(): void
    {
        $vendeur = $this->login(TestData::VENDEUR);
        $sale = fn (string $num, array $line): array => [
            'id' => (string) Uuid::v7(),
            'type' => 'sale.create',
            'occurredAt' => (new \DateTimeImmutable('-1 hour'))->format(\DATE_ATOM),
            'payload' => ['id' => (string) Uuid::v7(), 'number' => $num, 'lines' => [$line], 'returnedEmpty' => 0, 'paymentMethod' => 'cash'],
        ];
        $r = $vendeur->request('POST', '/api/sync', ['json' => ['operations' => [
            $sale('C1-100001', ['siteProduct' => $this->siteProduct('Beaufort'), 'quantity' => 1]),
            $sale('C1-100002', ['product' => $this->product('Beaufort'), 'quantity' => 1]),
            $sale('C1-100003', ['quantity' => 1]),
        ]]])->toArray()['results'];
        self::assertSame(['applied', 'applied', 'rejected'], array_column($r, 'status'), json_encode($r));

        $mag = $this->login(TestData::MAGASINIER);
        $op = fn (string $type, array $payload): array => ['id' => (string) Uuid::v7(), 'type' => $type, 'payload' => $payload, 'occurredAt' => (new \DateTimeImmutable('-1 hour'))->format(\DATE_ATOM)];
        $r = $mag->request('POST', '/api/sync', ['json' => ['operations' => [
            $op('breakage.declare', ['siteProduct' => $this->siteProduct('Coca-Cola'), 'fullCrates' => 1, 'reason' => 'Chute']),
            $op('breakage.declare', ['product' => $this->product('Coca-Cola'), 'fullCrates' => 1, 'reason' => 'Chute']),
            $op('breakage.declare', ['fullCrates' => 1, 'reason' => 'Chute']),
        ]]])->toArray()['results'];
        self::assertSame(['applied', 'applied', 'rejected'], array_column($r, 'status'), json_encode($r));

        $r = $mag->request('POST', '/api/sync', ['json' => ['operations' => [
            $op('crate_return.create', ['customer' => $this->iri('customers', $this->data->bonCoin), 'crates' => 2, 'siteProduct' => $this->siteProduct('Castel')]),
            $op('crate_return.create', ['customer' => $this->iri('customers', $this->data->bonCoin), 'crates' => 2, 'product' => $this->product('Castel')]),
            $op('crate_return.create', ['customer' => $this->iri('customers', $this->data->bonCoin), 'crates' => 2]),
        ]]])->toArray()['results'];
        self::assertSame(['applied', 'applied', 'rejected'], array_column($r, 'status'), json_encode($r));
    }

    public function testSiteProductAutreSiteOuRetireRefuse(): void
    {
        $vendeur = $this->login(TestData::VENDEUR);
        $this->ouvrirCaisse($vendeur);
        $vendeur->request('POST', '/api/sales', ['json' => [
            'lines' => [['siteProduct' => $this->siteProduct('Beaufort', $this->data->depotB), 'quantity' => 1]],
            'returnedEmpty' => 1,
            'paymentMethod' => 'cash',
        ]]);
        self::assertResponseStatusCodeSame(422);

        $this->em()->getConnection()->executeStatement(
            'UPDATE dp_site_product SET active = 0 WHERE site_id = ? AND product_id = ?',
            [$this->data->depotA->getId()->toBinary(), $this->data->produits['Castel']->getId()->toBinary()],
        );
        $vendeur->request('POST', '/api/sales', ['json' => [
            'lines' => [['siteProduct' => $this->siteProduct('Castel'), 'quantity' => 1]],
            'returnedEmpty' => 1,
            'paymentMethod' => 'cash',
        ]]);
        self::assertResponseStatusCodeSame(422);
    }

    public function testCategoriesBiereBiereEtDroits(): void
    {
        $gerant = $this->login(TestData::GERANT);
        $premiere = $gerant->request('POST', '/api/categories', ['json' => ['label' => 'bières']]);
        self::assertResponseStatusCodeSame(200);
        $seconde = $gerant->request('POST', '/api/categories', ['json' => ['label' => 'Bière']]);
        self::assertResponseStatusCodeSame(200);
        self::assertSame($premiere->toArray()['id'], $seconde->toArray()['id']);

        $this->login(TestData::VENDEUR)->request('POST', '/api/categories', ['json' => ['label' => 'Vins']]);
        self::assertResponseStatusCodeSame(403);
        $this->login(TestData::MAGASINIER)->request('POST', '/api/categories', ['json' => ['label' => 'Vins']]);
        self::assertResponseStatusCodeSame(403);
    }

    public function testVisibiliteSiteProductsEtPatchInterdit(): void
    {
        $vendeur = $this->login(TestData::VENDEUR)->request('GET', '/api/site_products')->toArray()['member'][0];
        foreach (['purchasePrice', 'fullCrates', 'emptyCrates', 'alertThreshold', 'traces'] as $champ) {
            self::assertArrayNotHasKey($champ, $vendeur);
        }
        $magasinier = $this->login(TestData::MAGASINIER)->request('GET', '/api/site_products')->toArray()['member'][0];
        foreach (['purchasePrice', 'fullCrates', 'emptyCrates', 'alertThreshold', 'traces'] as $champ) {
            self::assertArrayNotHasKey($champ, $magasinier);
        }
        $gerant = $this->login(TestData::GERANT)->request('GET', '/api/site_products')->toArray()['member'][0];
        foreach (['purchasePrice', 'fullCrates', 'emptyCrates', 'alertThreshold', 'traces'] as $champ) {
            self::assertArrayHasKey($champ, $gerant);
        }

        $this->login(TestData::VENDEUR)->request('PATCH', $this->siteProduct('Castel'), ['json' => ['salePrice' => 1], 'headers' => ['content-type' => 'application/merge-patch+json']]);
        self::assertResponseStatusCodeSame(403);
        $this->login(TestData::MAGASINIER)->request('PATCH', $this->siteProduct('Castel'), ['json' => ['salePrice' => 1], 'headers' => ['content-type' => 'application/merge-patch+json']]);
        self::assertResponseStatusCodeSame(403);
    }

    public function testOrigineEtTracesMasqueesPourUneAutreCompagnie(): void
    {
        // Deuxième compagnie et son vendeur.
        $country = $this->data->country['BJ'];
        $companyB = (new \App\Entity\Company())->setName('Autre Compagnie')->setCountry($country)->setCurrency('XOF');
        $this->em()->persist($companyB);
        $siteB = (new \App\Entity\Site())->setCompany($companyB)->setCountry($country)->setName('Dépôt Autre')->setCity('Cotonou')->setShiftHours([]);
        $this->em()->persist($siteB);
        $userB = (new \App\Entity\User())->setName('Vendeur')->setFirstName('Autre')->setPhone('+22996000001')->setPassword($this->data->users[TestData::VENDEUR]->getPassword())->setPinHash($this->data->users[TestData::VENDEUR]->getPinHash());
        $this->em()->persist($userB);
        $this->em()->persist(new \App\Entity\Membership($userB, $companyB, \App\Enum\MemberRole::SELLER, $siteB));
        $this->em()->flush();

        $client = $this->login('+22996000001');
        $produit = $client->request('GET', '/api/products')->toArray()['member'][0];
        self::assertArrayNotHasKey('createdBySite', $produit);
        $categorie = $client->request('GET', '/api/categories')->toArray()['member'][0];
        self::assertArrayNotHasKey('createdBySite', $categorie);
        self::assertArrayNotHasKey('traces', $categorie);
    }

    public function testReconstructionDuCacheSiteProduct(): void
    {
        $vendeur = $this->login(TestData::VENDEUR);
        $this->ouvrirCaisse($vendeur);
        $vendeur->request('POST', '/api/sales', ['json' => [
            'lines' => [['siteProduct' => $this->siteProduct('Guinness'), 'quantity' => 3]],
            'returnedEmpty' => 3,
            'paymentMethod' => 'cash',
        ]]);
        self::assertResponseStatusCodeSame(201);
        self::assertSame([181, 64], $this->stock('Guinness'));

        $this->em()->getConnection()->executeStatement(
            'UPDATE dp_site_product SET full_crates = 1 WHERE site_id = ? AND product_id = ?',
            [$this->data->depotA->getId()->toBinary(), $this->data->produits['Guinness']->getId()->toBinary()],
        );
        $tester = new CommandTester((new Application(static::bootKernel()))->find('app:stock:rebuild'));
        self::assertSame(1, $tester->execute(['--check' => true]));
        self::assertSame(0, $tester->execute([]));
        self::assertSame([181, 64], $this->stock('Guinness'));
    }

    public function testPrixIsoleParSiteEtCategorieModifiableParSuperAdmin(): void
    {
        $gerantA = $this->login(TestData::GERANT);
        $gerantA->request('PATCH', $this->siteProduct('Castel'), ['json' => ['salePrice' => 8000], 'headers' => ['content-type' => 'application/merge-patch+json']]);
        self::assertResponseIsSuccessful();
        $gerantB = $this->login(TestData::GERANT_B);
        $castelB = $gerantB->request('GET', '/api/site_products?q=castel')->toArray()['member'][0];
        self::assertSame(7200, $castelB['salePrice']);

        $admin = $this->login(TestData::ADMIN);
        $admin->request('PATCH', $this->iri('categories', $this->data->categories['beer']), ['json' => ['label' => 'Bière pression', 'sortOrder' => 15], 'headers' => ['content-type' => 'application/merge-patch+json']]);
        self::assertResponseIsSuccessful();
        self::assertSame('biere-pression', $admin->getResponse()->toArray()['slug']);
        $refus = $gerantA->request('PATCH', $this->iri('categories', $this->data->categories['beer']), ['json' => ['label' => 'Autre'], 'headers' => ['content-type' => 'application/merge-patch+json']]);
        self::assertSame(403, $refus->getStatusCode());
    }

    public function testSchemaDoctrineEnSync(): void
    {
        $tester = new CommandTester((new Application(static::bootKernel()))->find('doctrine:schema:validate'));
        self::assertSame(0, $tester->execute([]));
    }
}
