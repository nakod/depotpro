<?php

namespace App\Tests\Functional;

use App\Entity\Alert;
use App\Enum\AlertSeverity;
use App\Enum\AlertType;
use App\Handler\AlertNotificationHandler;
use App\Notification\AlertNotification;
use App\Service\Schedule\TaskRunner;
use App\Tests\Fixtures\TestData;

/**
 * Lot 10 : alertes, envoi WhatsApp (sender simulé), tâches planifiées.
 */
class AlerteTest extends AppApiTestCase
{
    public function testEcartDInventaireEnvoieLeMessageDeLApercu(): void
    {
        $lines = [['product' => $this->product('Castel'), 'quantity' => 262, 'emptyCrates' => 88]];
        $inv = $this->login(TestData::MAGASINIER)->request('POST', '/api/stock_counts', ['json' => ['lines' => $lines]])->toArray();
        $this->login(TestData::GERANT)->request('POST', $inv['@id'].'/validate', ['json' => ['reasons' => [$this->data->produits['Castel']->getId()->toRfc4122() => 'unexplained']]]);
        self::assertResponseIsSuccessful();

        $em = $this->em();
        $alerte = $em->getRepository(Alert::class)->findOneBy(['type' => AlertType::COUNT_DISCREPANCY]);
        self::assertSame("Écart d'inventaire de 3 casiers sur Castel 65 cl (équipe soir). Valeur : 19 350 FCFA.", $alerte->getMessage());

        // Déjà partie à la fin de la requête de validation (file Messenger synchrone en test).
        self::assertNotNull($alerte->getWhatsappSentAt());
        $this->em()->getConnection()->executeStatement('UPDATE dp_alert SET whatsapp_sent_at = NULL');
        $this->em()->clear();
        $sender = $this->whatsapp();
        $sender->vider();
        static::getContainer()->get(AlertNotificationHandler::class)(new AlertNotification($alerte->getId()->toRfc4122(), $this->data->depotA->getId()->toRfc4122()));
        self::assertSame([['number' => '+2290197112233', 'message' => "Dépôt Fifadji · Écart d'inventaire de 3 casiers sur Castel 65 cl (équipe soir). Valeur : 19 350 FCFA."]], $sender->getEnvoyes());
        // Jamais envoyée deux fois.
        static::getContainer()->get(AlertNotificationHandler::class)(new AlertNotification($alerte->getId()->toRfc4122(), $this->data->depotA->getId()->toRfc4122()));
        self::assertCount(1, $sender->getEnvoyes());
    }

    public function testTypeDesactiveNonEnvoye(): void
    {
        $this->data->depotA->setAlertPreferences(['types' => ['low_stock']]);
        $alerte = new Alert($this->data->depotA, AlertType::CASH_DISCREPANCY, AlertSeverity::WARNING, 'test');
        $this->em()->persist($alerte);
        $this->em()->flush();
        $this->whatsapp()->vider();
        static::getContainer()->get(AlertNotificationHandler::class)(new AlertNotification($alerte->getId()->toRfc4122(), $this->data->depotA->getId()->toRfc4122()));
        self::assertSame([], $this->whatsapp()->getEnvoyes());
    }

    public function testAlertesLisiblesParLeGerantSeulement(): void
    {
        $vendeur = $this->login(TestData::VENDEUR);
        $this->ouvrirCaisse($vendeur);
        $vendeur->request('POST', '/api/sales', ['json' => $this->venteMaquette(['lines' => [['product' => $this->product('La Béninoise'), 'quantity' => 30]], 'returnedEmpty' => 30])]);
        $gerant = $this->login(TestData::GERANT);
        $alertes = $gerant->request('GET', '/api/alerts')->toArray()['member'];
        self::assertSame('low_stock', $alertes[0]['type']);
        $gerant->request('POST', $alertes[0]['@id'].'/read');
        self::assertResponseIsSuccessful();
        $this->login(TestData::VENDEUR)->request('GET', '/api/alerts');
        self::assertResponseStatusCodeSame(403);
    }

    public function testTachesPlanifiees(): void
    {
        $runner = static::getContainer()->get(TaskRunner::class);
        $maintenant = new \DateTimeImmutable('2026-12-02 10:07:00');
        $premier = $runner->run([], false, $maintenant);
        $statuts = array_column($premier, 'status', 'name');
        self::assertSame('ok', $statuts['alerts']);
        self::assertSame('ok', $statuts['reconciliation']);

        // Même minute : rien n'est dû une seconde fois.
        $second = $runner->run([], false, $maintenant);
        self::assertSame(['non due'], array_values(array_unique(array_column($second, 'status'))));
    }
}
