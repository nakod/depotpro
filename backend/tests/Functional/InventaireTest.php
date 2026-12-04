<?php

namespace App\Tests\Functional;

use App\Tests\Fixtures\TestData;

/**
 * Lot 8 : inventaire à l'aveugle, écarts, motifs, validation par une autre personne.
 */
class InventaireTest extends AppApiTestCase
{
    private function stockCount(string $qui = TestData::MAGASINIER): array
    {
        $lines = [];
        foreach (TestData::STOCK as $name => [$p, $v]) {
            $lines[] = ['product' => $this->product($name), 'quantity' => $p, 'emptyCrates' => $v];
        }
        // Écarts de la maquette : Castel −3 pleins, Guinness −2 vides, Coca −1 plein +2 vides, Eau −2.
        $lines[3] = ['product' => $this->product('Castel'), 'quantity' => 262, 'emptyCrates' => 88];
        $lines[4] = ['product' => $this->product('Guinness'), 'quantity' => 184, 'emptyCrates' => 59];
        $lines[1] = ['product' => $this->product('Coca-Cola'), 'quantity' => 53, 'emptyCrates' => 120];
        $lines[6] = ['product' => $this->product('Eau minérale'), 'quantity' => 218, 'emptyCrates' => null];
        $r = $this->login($qui)->request('POST', '/api/stock_counts', ['json' => ['lines' => $lines]]);
        self::assertResponseStatusCodeSame(201);

        return $r->toArray();
    }

    public function testInventaireDeLaMaquette(): void
    {
        $inv = $this->stockCount();
        self::assertSame('counted', $inv['status']);
        // À l'aveugle : aucun théorique renvoyé au compteur.
        self::assertArrayNotHasKey('expectedFull', $inv['lines'][0]);
        $vu = $this->login(TestData::MAGASINIER)->request('GET', $inv['@id'])->toArray();
        self::assertArrayNotHasKey('expectedFull', $vu['lines'][0]);

        $gerant = $this->login(TestData::GERANT);
        $ids = fn (string $name) => $this->data->produits[$name]->getId()->toRfc4122();
        $gerant->request('POST', $inv['@id'].'/validate', ['json' => ['reasons' => [$ids('Castel') => 'unexplained', $ids('Guinness') => 'loss_theft']]]);
        self::assertResponseStatusCodeSame(422);
        self::assertStringContainsString('Coca-Cola', $gerant->getResponse()->getContent(false));

        $r = $gerant->request('POST', $inv['@id'].'/validate', ['json' => ['reasons' => [
            $ids('Castel') => 'unexplained', $ids('Guinness') => 'loss_theft', $ids('Coca-Cola') => 'breakage', $ids('Eau minérale') => 'input_error',
        ]]]);
        self::assertResponseIsSuccessful();
        $valide = $r->toArray();
        self::assertSame('validated', $valide['status']);
        $castel = array_values(array_filter($valide['lines'], static fn ($l) => 'Castel' === $l['productName']))[0];
        self::assertSame(265, $castel['expectedFull']);
        self::assertSame(-3, $castel['discrepancyFull']);
        self::assertSame(-3 * 6450, $castel['discrepancyValue']);

        self::assertSame([262, 88], $this->stock('Castel'));
        self::assertSame([184, 59], $this->stock('Guinness'));
        self::assertSame([53, 120], $this->stock('Coca-Cola'));
        self::assertSame([218, 0], $this->stock('Eau minérale'));
        self::assertSame(4, $this->compter('dp_alert', "type = 'count_discrepancy'"));
        $pdf = $gerant->request('GET', $inv['@id'].'/report.pdf');
        self::assertStringStartsWith('%PDF', $pdf->getContent());
    }

    public function testValidationParUneAutrePersonne(): void
    {
        $inv = $this->stockCount(TestData::GERANT);
        $this->login(TestData::GERANT)->request('POST', $inv['@id'].'/validate', ['json' => ['reasons' => []]]);
        self::assertResponseStatusCodeSame(422);
        self::assertStringContainsString('autre personne', $this->getClient()->getResponse()->getContent(false));
        $this->login(TestData::MAGASINIER)->request('POST', $inv['@id'].'/validate', ['json' => ['reasons' => []]]);
        self::assertResponseStatusCodeSame(403);
    }
}
