<?php

namespace App\Tests\Functional;

use App\Tests\Fixtures\TestData;

/**
 * Lot 7 : réception fournisseur, comptage à l'aveugle.
 */
class ReceptionTest extends AppApiTestCase
{
    public function testReceptionDeLaMaquette(): void
    {
        $mag = $this->login(TestData::MAGASINIER);
        $r = $mag->request('POST', '/api/purchase_receipts', ['json' => [
            'supplier' => $this->iri('suppliers', $this->data->sobebra), 'deliveryNoteNumber' => '48214', 'returnedEmpty' => 260,
            'lines' => [
                ['product' => $this->product('La Béninoise'), 'quantity' => 150],
                ['product' => $this->product('Castel'), 'quantity' => 78],
                ['product' => $this->product('Malta Guinness'), 'quantity' => 40],
            ],
        ]]);
        self::assertResponseStatusCodeSame(201);
        $rec = $r->toArray();
        self::assertSame('R-000001', $rec['number']);
        self::assertSame(268, $rec['totalCountedCrates']);
        // Stock inchangé tant que ce n'est pas validé.
        self::assertSame([38, 142], $this->stock('La Béninoise'));

        $this->login(TestData::GERANT)->request('POST', $rec['@id'].'/validate', ['json' => ['invoicedQuantities' => [
            $this->data->produits['La Béninoise']->getId()->toRfc4122() => 150,
            $this->data->produits['Castel']->getId()->toRfc4122() => 80,
            $this->data->produits['Malta Guinness']->getId()->toRfc4122() => 40,
        ]]]);
        self::assertResponseIsSuccessful();

        // Le magasinier ne voit jamais les quantités facturées ni les montants.
        $vu = $mag->request('GET', $rec['@id'])->toArray();
        self::assertSame('validated', $vu['status']);
        self::assertArrayNotHasKey('invoicedQuantity', $vu['lines'][1]);
        self::assertArrayNotHasKey('discrepancy', $vu['lines'][1]);
        self::assertArrayNotHasKey('totalAmount', $vu);

        $g = $this->login(TestData::GERANT)->request('GET', $rec['@id'])->toArray();
        $castel = array_values(array_filter($g['lines'], static fn ($l) => 'Castel' === $l['productName']))[0];
        self::assertSame(80, $castel['invoicedQuantity']);
        self::assertSame(-2, $castel['discrepancy']);
        // Marchandise facturée : 150×5 900 + 80×6 450 + 40×8 600 ; consigne : 268 − 260 = 8 × 3 600.
        self::assertSame(150 * 5900 + 80 * 6450 + 40 * 8600, $g['totalAmount'] - 8 * 3600);

        // Pleins +, vides rendus −.
        self::assertSame([188, 142 - 150], $this->stock('La Béninoise'));
        self::assertSame([265 + 78, 88 - 78], $this->stock('Castel'));
        self::assertSame([136, 40 - 32], $this->stock('Malta Guinness'));
        self::assertSame(1, $this->compter('dp_alert', "type = 'receipt_discrepancy'"));
        $message = $this->em()->getConnection()->fetchOne("SELECT message FROM dp_alert WHERE type = 'receipt_discrepancy'");
        self::assertStringContainsString('Castel 65 cl -2', $message);

        $this->login(TestData::GERANT)->request('POST', $rec['@id'].'/validate', ['json' => ['invoicedQuantities' => []]]);
        self::assertResponseStatusCodeSame(422);
        $pdf = $this->login(TestData::GERANT)->request('GET', $rec['@id'].'/delivery-note.pdf');
        self::assertStringStartsWith('%PDF', $pdf->getContent());
    }

    public function testValidationReserveeAuGerant(): void
    {
        $mag = $this->login(TestData::MAGASINIER);
        $rec = $mag->request('POST', '/api/purchase_receipts', ['json' => ['lines' => [['product' => $this->product('Castel'), 'quantity' => 5]]]])->toArray();
        $mag->request('POST', $rec['@id'].'/validate', ['json' => ['invoicedQuantities' => []]]);
        self::assertResponseStatusCodeSame(403);
        $this->login(TestData::VENDEUR)->request('GET', '/api/purchase_receipts');
        self::assertResponseStatusCodeSame(403);
    }

    public function testDocumentTeleverse(): void
    {
        $tmp = tempnam(sys_get_temp_dir(), 'bl').'.png';
        file_put_contents($tmp, base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='));
        $mag = $this->login(TestData::MAGASINIER);
        $r = $mag->request('POST', '/api/medias', [
            'headers' => ['content-type' => 'multipart/form-data'],
            'extra' => ['files' => ['file' => new \Symfony\Component\HttpFoundation\File\UploadedFile($tmp, 'bl.png', 'image/png', null, true)]],
        ]);
        self::assertResponseStatusCodeSame(201);
        $media = $r->toArray();
        self::assertSame('image/png', $media['mimeType']);
        $url = parse_url($media['contentUrl']);
        $contenu = static::createClient()->request('GET', $url['path'].'?'.$url['query']);
        self::assertResponseIsSuccessful();
        self::assertSame('image/png', $contenu->getHeaders()['content-type'][0]);
        static::createClient()->request('GET', $url['path'].'?expires=9999999999&_hash=faux');
        self::assertResponseStatusCodeSame(403);
    }
}
