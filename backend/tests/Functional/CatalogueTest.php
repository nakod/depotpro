<?php

namespace App\Tests\Functional;

use App\Tests\Fixtures\TestData;

/**
 * Lot 1 : catalogue générique, catégories et fiches du site (point 10).
 */
class CatalogueTest extends AppApiTestCase
{
    public function testCategoriesReutiliseesParSlugEtDroits(): void
    {
        $gerant = $this->login(TestData::GERANT);
        $bieres = $gerant->request('POST', '/api/categories', ['json' => ['label' => 'bières']]);
        self::assertResponseStatusCodeSame(200);
        self::assertSame($this->data->categories['beer']->getId()->toRfc4122(), $bieres->toArray()['id']);

        $jus = $gerant->request('POST', '/api/categories', ['json' => ['label' => 'Jus']]);
        self::assertResponseStatusCodeSame(201);
        self::assertSame('jus', $jus->toArray()['slug']);

        $gerant->request('POST', '/api/categories', ['json' => ['label' => 'JUS']]);
        self::assertResponseStatusCodeSame(200);
        self::assertSame($jus->toArray()['id'], $gerant->getResponse()->toArray()['id']);

        $this->login(TestData::VENDEUR)->request('POST', '/api/categories', ['json' => ['label' => 'Vins']]);
        self::assertResponseStatusCodeSame(403);
        $this->login(TestData::MAGASINIER)->request('POST', '/api/categories', ['json' => ['label' => 'Vins']]);
        self::assertResponseStatusCodeSame(403);
    }

    public function testCatalogueDuSiteEtDroitsDeLecture(): void
    {
        $vendeur = $this->login(TestData::VENDEUR)->request('GET', '/api/site_products?q=beaufort')->toArray();
        self::assertSame(7800, $vendeur['member'][0]['salePrice']);
        self::assertArrayNotHasKey('purchasePrice', $vendeur['member'][0]);
        self::assertArrayNotHasKey('fullCrates', $vendeur['member'][0]);

        $magasinier = $this->login(TestData::MAGASINIER)->request('GET', '/api/site_products')->toArray();
        self::assertArrayNotHasKey('purchasePrice', $magasinier['member'][0]);
        self::assertArrayNotHasKey('fullCrates', $magasinier['member'][0]);

        $gerant = $this->login(TestData::GERANT)->request('GET', '/api/site_products?q=beaufort')->toArray();
        self::assertSame(7000, $gerant['member'][0]['purchasePrice']);
        self::assertSame(412, $gerant['member'][0]['fullCrates']);
    }

    public function testCreationProduitIntrouvableCategorieEtReutilisation(): void
    {
        $gerant = $this->login(TestData::GERANT);
        $avant = $this->compter('dp_product');
        $fichesAvant = $this->compter('dp_site_product');
        $r = $gerant->request('POST', '/api/site_products', ['json' => [
            'newProduct' => ['name' => 'Flag', 'format' => '65 cl · casier 12', 'newCategory' => 'Spiritueux', 'deposit' => true],
            'salePrice' => 6500,
            'purchasePrice' => 5000,
            'alertThreshold' => 12,
        ]]);
        self::assertResponseStatusCodeSame(201);
        $fiche = $r->toArray();
        self::assertSame('Flag', $fiche['name']);
        self::assertSame('Spiritueux', $fiche['categoryLabel']);
        self::assertSame($avant + 1, $this->compter('dp_product'));
        self::assertSame(1, $this->compter('dp_category', 'slug = ?', ['spiritueux']));

        // Même produit (nom + format, casse et accents ignorés) : doublon dans le catalogue du site.
        $gerant->request('POST', '/api/site_products', ['json' => [
            'newProduct' => ['name' => 'flag', 'format' => '65 cl · casier 12', 'newCategory' => 'Spiritueux'],
            'salePrice' => 6600,
            'purchasePrice' => 5100,
        ]]);
        self::assertResponseStatusCodeSame(409);

        // Un autre site réutilise le produit générique, sans créer de doublon.
        $gerantB = $this->login(TestData::GERANT_B);
        $gerantB->request('POST', '/api/site_products', ['json' => [
            'newProduct' => ['name' => 'Flag', 'format' => '65 cl · casier 12', 'category' => $this->iri('categories', $this->data->categories['beer'])],
            'salePrice' => 6400,
            'purchasePrice' => 4900,
        ]]);
        self::assertResponseStatusCodeSame(201);
        self::assertSame($avant + 1, $this->compter('dp_product'));
        self::assertSame($fichesAvant + 2, $this->compter('dp_site_product'));
    }

    public function testAjoutProduitExistantEtPrixTraceEtVersion(): void
    {
        $gerant = $this->login(TestData::GERANT);
        $gerant->request('POST', '/api/site_products', ['json' => [
            'product' => $this->product('Castel'),
            'salePrice' => 7300,
            'purchasePrice' => 6500,
        ]]);
        self::assertResponseStatusCodeSame(409);

        $fiche = $gerant->request('GET', '/api/site_products?q=castel')->toArray()['member'][0];
        $patch = $gerant->request('PATCH', '/api/site_products/'.$fiche['id'], ['json' => [
            'salePrice' => 7500,
            'purchasePrice' => 6600,
            'version' => $fiche['version'],
        ], 'headers' => ['content-type' => 'application/merge-patch+json']]);
        self::assertResponseIsSuccessful();
        self::assertSame(7500, $patch->toArray()['salePrice']);
        self::assertSame(6600, $patch->toArray()['purchasePrice']);
        $traces = $patch->toArray()['traces'];
        self::assertSame('updated', $traces[0]['action']);
        self::assertSame([7200, 7500], $traces[0]['changes']['salePrice']);
        self::assertSame(2, $patch->toArray()['version']);

        // Version dépassée : 409.
        $gerant->request('PATCH', '/api/site_products/'.$fiche['id'], ['json' => [
            'salePrice' => 7600,
            'version' => 1,
        ], 'headers' => ['content-type' => 'application/merge-patch+json']]);
        self::assertResponseStatusCodeSame(409);

        $this->login(TestData::VENDEUR)->request('PATCH', '/api/site_products/'.$fiche['id'], ['json' => [
            'salePrice' => 1,
        ], 'headers' => ['content-type' => 'application/merge-patch+json']]);
        self::assertResponseStatusCodeSame(403);
        self::assertSame(1, $this->compter('dp_audit_log', "action = 'price.update'"));
    }

    public function testFiltreCategorieDuCatalogue(): void
    {
        $gerant = $this->login(TestData::GERANT);
        $r = $gerant->request('GET', '/api/site_products?category='.urlencode($this->iri('categories', $this->data->categories['water'])))->toArray();
        self::assertSame(['Eau minérale'], array_column($r['member'], 'name'));
    }
}
