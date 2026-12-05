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

    public function testAchatGerantValideEtRegleEnUneFois(): void
    {
        $gerant = $this->login(TestData::GERANT);
        $r = $gerant->request('POST', '/api/purchase_receipts', ['json' => [
            'supplier' => $this->iri('suppliers', $this->data->sobebra),
            'deliveryNoteNumber' => 'BL-2026-77',
            'returnedEmpty' => 8,
            'lines' => [['product' => $this->product('Castel'), 'quantity' => 10, 'purchasePrice' => 6500]],
            'payments' => [
                ['mode' => 'cash', 'amount' => 30000],
                ['mode' => 'mtn_momo', 'amount' => 42200, 'externalReference' => 'MOMO-77'],
            ],
        ]]);
        self::assertResponseStatusCodeSame(201, $r->getContent(false));
        $achat = $r->toArray();
        self::assertSame('validated', $achat['status']);
        self::assertSame(65000 + 2 * 3600, $achat['totalAmount']);
        self::assertSame([275, 80], $this->stock('Castel'));
        self::assertSame(2, $this->compter('dp_supplier_payment'));
        self::assertSame(3, $this->compter('dp_supplier_ledger_entry'));
        self::assertSame($achat['totalAmount'], (int) $this->em()->getConnection()->fetchOne("SELECT amount FROM dp_supplier_ledger_entry WHERE type = 'purchase'"));
        self::assertSame(0, (int) $this->em()->getConnection()->fetchOne('SELECT SUM(amount) FROM dp_supplier_ledger_entry'));

        $fournisseur = $gerant->request('GET', $this->iri('suppliers', $this->data->sobebra))->toArray();
        self::assertSame(0, $fournisseur['balance']);
    }

    public function testPaiementFournisseurNeDepassePasLeDu(): void
    {
        $gerant = $this->login(TestData::GERANT);
        $achat = $gerant->request('POST', '/api/purchase_receipts', ['json' => [
            'supplier' => $this->iri('suppliers', $this->data->sobebra),
            'returnedEmpty' => 10,
            'lines' => [['product' => $this->product('Castel'), 'quantity' => 10]],
        ]])->toArray();
        self::assertSame(64500, $achat['totalAmount']);
        $fournisseur = $gerant->request('GET', $this->iri('suppliers', $this->data->sobebra))->toArray();
        self::assertSame(64500, $fournisseur['balance']);

        $gerant->request('POST', '/api/supplier_payments', ['json' => [
            'supplier' => $this->iri('suppliers', $this->data->sobebra), 'mode' => 'cash', 'amount' => 70000,
        ]]);
        self::assertResponseStatusCodeSame(422);
        $paiement = $gerant->request('POST', '/api/supplier_payments', ['json' => [
            'supplier' => $this->iri('suppliers', $this->data->sobebra), 'mode' => 'cash', 'amount' => 30000,
            'purchaseReceipt' => $achat['@id'],
        ]]);
        self::assertResponseStatusCodeSame(201, $paiement->getContent(false));
        $paye = $paiement->toArray();
        $ref = is_array($paye['purchaseReceipt'] ?? null) ? $paye['purchaseReceipt']['@id'] : ($paye['purchaseReceipt'] ?? null);
        self::assertSame($achat['@id'], $ref);
        // Un second paiement ne peut pas dépasser le reste dû sur l'achat.
        $gerant->request('POST', '/api/supplier_payments', ['json' => [
            'supplier' => $this->iri('suppliers', $this->data->sobebra), 'mode' => 'cash', 'amount' => 40000,
            'purchaseReceipt' => $achat['@id'],
        ]]);
        self::assertResponseStatusCodeSame(422);
        $paiement = $gerant->request('POST', '/api/supplier_payments', ['json' => [
            'supplier' => $this->iri('suppliers', $this->data->sobebra), 'mode' => 'cash', 'amount' => 34500,
            'purchaseReceipt' => $achat['@id'],
        ]]);
        self::assertResponseStatusCodeSame(201, $paiement->getContent(false));
        $gerant->request('POST', '/api/supplier_payments', ['json' => [
            'supplier' => $this->iri('suppliers', $this->data->sobebra), 'mode' => 'cash', 'amount' => 1,
        ]]);
        self::assertResponseStatusCodeSame(422);
        $fournisseur = $gerant->request('GET', $this->iri('suppliers', $this->data->sobebra))->toArray();
        self::assertSame(0, $fournisseur['balance']);

        $this->login(TestData::MAGASINIER)->request('POST', '/api/supplier_payments', ['json' => [
            'supplier' => $this->iri('suppliers', $this->data->sobebra), 'mode' => 'cash', 'amount' => 1,
        ]]);
        self::assertResponseStatusCodeSame(403);
    }

    public function testSoldeFournisseurMasqueAuMagasinier(): void
    {
        $gerant = $this->login(TestData::GERANT);
        $gerant->request('POST', '/api/purchase_receipts', ['json' => [
            'supplier' => $this->iri('suppliers', $this->data->sobebra),
            'returnedEmpty' => 5,
            'lines' => [['product' => $this->product('Castel'), 'quantity' => 5]],
        ]]);
        self::assertResponseStatusCodeSame(201);
        $mag = $this->login(TestData::MAGASINIER);
        $liste = $mag->request('GET', '/api/suppliers')->toArray()['member'];
        $sobebra = array_values(array_filter($liste, static fn ($s) => 'SOBEBRA' === $s['name']))[0];
        self::assertArrayNotHasKey('balance', $sobebra);
        $vu = $gerant->request('GET', '/api/suppliers')->toArray()['member'];
        $sobebra = array_values(array_filter($vu, static fn ($s) => 'SOBEBRA' === $s['name']))[0];
        self::assertSame(5 * 6450, $sobebra['balance']);
    }

    public function testPrixAchatDuMagasinierIgnore(): void
    {
        $mag = $this->login(TestData::MAGASINIER);
        $r = $mag->request('POST', '/api/purchase_receipts', ['json' => [
            'supplier' => $this->iri('suppliers', $this->data->sobebra),
            'returnedEmpty' => 5,
            'lines' => [['product' => $this->product('Castel'), 'quantity' => 5, 'purchasePrice' => 1]],
        ]]);
        self::assertResponseStatusCodeSame(201);
        self::assertSame('counted', $r->toArray()['status']);
        self::assertSame([265, 88], $this->stock('Castel'));

        $this->login(TestData::GERANT)->request('POST', $r->toArray()['@id'].'/validate', ['json' => ['invoicedQuantities' => []]]);
        self::assertResponseIsSuccessful();
        $g = $this->login(TestData::GERANT)->request('GET', $r->toArray()['@id'])->toArray();
        self::assertSame(5 * 6450, $g['totalAmount']);
        self::assertSame(6450, $g['lines'][0]['unitPurchasePrice']);
    }

    public function testReglementTropPayeAnnuleToutAchat(): void
    {
        $gerant = $this->login(TestData::GERANT);
        $gerant->request('POST', '/api/purchase_receipts', ['json' => [
            'supplier' => $this->iri('suppliers', $this->data->sobebra),
            'returnedEmpty' => 10,
            'lines' => [['product' => $this->product('Castel'), 'quantity' => 10]],
            'payments' => [['mode' => 'cash', 'amount' => 30000], ['mode' => 'mtn_momo', 'amount' => 40000]],
        ]]);
        self::assertResponseStatusCodeSame(422);
        self::assertSame(0, $this->compter('dp_purchase_receipt'));
        self::assertSame(0, $this->compter('dp_supplier_payment'));
        self::assertSame(0, $this->compter('dp_supplier_ledger_entry'));
        self::assertSame([265, 88], $this->stock('Castel'));
    }

    public function testReglesPaiementFournisseur(): void
    {
        $gerant = $this->login(TestData::GERANT);
        $achat = $gerant->request('POST', '/api/purchase_receipts', ['json' => [
            'supplier' => $this->iri('suppliers', $this->data->sobebra),
            'returnedEmpty' => 10,
            'lines' => [['product' => $this->product('Castel'), 'quantity' => 10]],
        ]])->toArray();
        $fournisseur = $this->iri('suppliers', $this->data->sobebra);

        $gerant->request('POST', '/api/supplier_payments', ['json' => ['supplier' => $fournisseur, 'mode' => 'credit', 'amount' => 1000]]);
        self::assertResponseStatusCodeSame(422);
        self::assertSame(0, $this->compter('dp_cash_session'));
        self::assertSame(0, $this->compter('dp_supplier_payment'));

        $mag = $this->login(TestData::MAGASINIER);
        $compte = $mag->request('POST', '/api/purchase_receipts', ['json' => [
            'supplier' => $fournisseur, 'returnedEmpty' => 5, 'lines' => [['product' => $this->product('Castel'), 'quantity' => 5]],
        ]])->toArray();
        $gerant = $this->login(TestData::GERANT);
        $gerant->request('POST', '/api/supplier_payments', ['json' => [
            'supplier' => $fournisseur, 'purchaseReceipt' => $compte['@id'], 'mode' => 'cash', 'amount' => 1000,
        ]]);
        self::assertResponseStatusCodeSame(422);

        $autre = (new \App\Entity\Company())->setName('Autre compagnie');
        $fournisseurAutre = (new \App\Entity\Supplier())->setName('Autre fournisseur')->setCompany($autre);
        $this->em()->persist($autre);
        $this->em()->persist($fournisseurAutre);
        $this->em()->flush();
        $gerant->request('POST', '/api/supplier_payments', ['json' => [
            'supplier' => $this->iri('suppliers', $fournisseurAutre), 'mode' => 'cash', 'amount' => 1000,
        ]]);
        self::assertResponseStatusCodeSame(422, $gerant->getResponse()->getContent(false));

        $r = $gerant->request('POST', '/api/supplier_payments', ['json' => [
            'supplier' => $fournisseur, 'purchaseReceipt' => $achat['@id'], 'mode' => 'cash', 'amount' => 1000,
        ]]);
        self::assertResponseStatusCodeSame(201, $r->getContent(false));
        self::assertSame(0, $this->compter('dp_payment'));
        self::assertSame(0, $this->compter('dp_cash_session'));
    }

    public function testSoldeFournisseurSepareParSite(): void
    {
        $a = $this->login(TestData::GERANT);
        $a->request('POST', '/api/purchase_receipts', ['json' => [
            'supplier' => $this->iri('suppliers', $this->data->sobebra), 'returnedEmpty' => 5,
            'lines' => [['product' => $this->product('Castel'), 'quantity' => 5]],
        ]]);
        self::assertResponseStatusCodeSame(201);

        $b = $this->login(TestData::GERANT_B, ['site' => $this->data->depotB->getId()->toRfc4122()]);
        $b->request('POST', '/api/purchase_receipts', ['json' => [
            'supplier' => $this->iri('suppliers', $this->data->sobebra), 'returnedEmpty' => 10,
            'lines' => [['siteProduct' => $this->siteProduct('Castel', $this->data->depotB), 'quantity' => 10]],
        ]]);
        self::assertResponseStatusCodeSame(201, $b->getResponse()->getContent(false));

        $lire = function (string $tel, string $site): int {
            $client = $this->login($tel, ['site' => $site]);
            $liste = $client->request('GET', '/api/suppliers')->toArray()['member'];

            return array_values(array_filter($liste, static fn ($s) => 'SOBEBRA' === $s['name']))[0]['balance'];
        };
        $siteA = $this->data->depotA->getId()->toRfc4122();
        $siteB = $this->data->depotB->getId()->toRfc4122();
        self::assertSame(5 * 6450, $lire(TestData::GERANT, $siteA));
        self::assertSame(10 * 6450, $lire(TestData::GERANT_B, $siteB));
        $this->login(TestData::GERANT)->request('POST', '/api/supplier_payments', ['json' => [
            'supplier' => $this->iri('suppliers', $this->data->sobebra), 'mode' => 'cash', 'amount' => 10000,
        ]]);
        self::assertResponseStatusCodeSame(201);
        self::assertSame(5 * 6450 - 10000, $lire(TestData::GERANT, $siteA));
        self::assertSame(10 * 6450, $lire(TestData::GERANT_B, $siteB));
    }

    public function testAchatGerantHorsLigneParSync(): void
    {
        $gerant = $this->login(TestData::GERANT);
        $operation = [
            'id' => (string) \Symfony\Component\Uid\Uuid::v7(),
            'type' => 'purchase.create',
            'occurredAt' => (new \DateTimeImmutable('-1 hour'))->format(\DATE_ATOM),
            'payload' => [
                'id' => (string) \Symfony\Component\Uid\Uuid::v7(),
                'supplier' => $this->iri('suppliers', $this->data->sobebra),
                'returnedEmpty' => 5,
                'lines' => [['product' => $this->product('Castel'), 'quantity' => 5, 'purchasePrice' => 6500]],
            ],
        ];
        $r = $gerant->request('POST', '/api/sync', ['json' => ['operations' => [$operation]]])->toArray()['results'];
        self::assertSame('applied', $r[0]['status'], json_encode($r));
        self::assertSame(1, $this->compter('dp_purchase_receipt', "status = 'validated'"));
        self::assertSame([270, 83], $this->stock('Castel'));
        self::assertSame(1, $this->compter('dp_supplier_ledger_entry', "type = 'purchase'"));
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
