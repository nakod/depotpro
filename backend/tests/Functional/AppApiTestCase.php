<?php

namespace App\Tests\Functional;

use ApiPlatform\Test\ApiTestCase;
use ApiPlatform\Test\Client;
use App\Service\Messaging\FakeWhatsAppSender;
use App\Service\Messaging\WhatsAppSenderInterface;
use App\Tests\Fixtures\TestData;
use Doctrine\ORM\EntityManagerInterface;

/**
 * Socle des tests fonctionnels (modèle auto-moto) : base vidée et rechargée
 * avant chaque test, client authentifié par rôle.
 */
abstract class AppApiTestCase extends ApiTestCase
{
    protected static ?bool $alwaysBootKernel = true;

    protected TestData $data;

    protected function setUp(): void
    {
        parent::setUp();
        $em = $this->em();
        $connection = $em->getConnection();
        $connection->executeStatement('SET FOREIGN_KEY_CHECKS = 0');
        foreach ($connection->createSchemaManager()->listTableNames() as $table) {
            if (str_starts_with($table, 'dp_')) {
                $connection->executeStatement('TRUNCATE TABLE `'.$table.'`');
            }
        }
        $connection->executeStatement('SET FOREIGN_KEY_CHECKS = 1');
        static::getContainer()->get('cache.app')->clear();
        $this->data = TestData::load($em);
    }

    protected function em(): EntityManagerInterface
    {
        return static::getContainer()->get(EntityManagerInterface::class);
    }

    /** Jeton JWT d'un compte (corps de connexion complété par $extra : depot, appareil). */
    protected function token(string $phone, array $extra = [], ?string $password = null): string
    {
        // Comptes plateforme : porte /admin/connexion (« platform: true »).
        $porte = TestData::PASSWORD === TestData::secret($phone) ? ['platform' => true] : [];
        $response = static::createClient()->request('POST', '/api/auth/login', ['json' => ['username' => $phone, 'password' => $password ?? TestData::secret($phone)] + $porte + $extra]);
        self::assertResponseIsSuccessful();

        return $response->toArray()['token'];
    }

    protected function login(string $phone, array $extra = []): Client
    {
        return $this->clientAvec($this->token($phone, $extra));
    }

    /** Première connexion : remplace le code (ou mot de passe) provisoire. */
    protected function choisirCode(Client $client, string $newSecret, ?string $oldSecret = null): void
    {
        $client->request('PATCH', '/api/me/password', [
            'json' => ['newSecret' => $newSecret] + (null !== $oldSecret ? ['oldSecret' => $oldSecret] : []),
            'headers' => ['content-type' => 'application/merge-patch+json'],
        ]);
        self::assertResponseIsSuccessful();
    }

    protected function clientAvec(string $token): Client
    {
        return static::createClient([], ['headers' => [
            'authorization' => 'Bearer '.$token,
            'accept' => 'application/ld+json',
        ]]);
    }

    protected function iri(string $resource, object $entity): string
    {
        return \sprintf('/api/%s/%s', $resource, $entity->getId()->toRfc4122());
    }

    protected function product(string $name): string
    {
        return $this->iri('products', $this->data->produits[$name]);
    }

    /** IRI de la fiche catalogue du produit pour un site (par défaut le dépôt A). */
    protected function siteProduct(string $name, ?\App\Entity\Site $site = null): string
    {
        $row = $this->em()->getConnection()->fetchOne(
            'SELECT id FROM dp_site_product WHERE site_id = ? AND product_id = ?',
            [($site ?? $this->data->depotA)->getId()->toBinary(), $this->data->produits[$name]->getId()->toBinary()],
        );

        return '/api/site_products/'.\Symfony\Component\Uid\Uuid::fromBinary($row)->toRfc4122();
    }

    /** Stock [pleins, vides] relu en base. */
    protected function stock(string $name, ?\App\Entity\Site $site = null): array
    {
        $row = $this->em()->getConnection()->fetchAssociative(
            'SELECT full_crates, empty_crates FROM dp_site_product WHERE site_id = ? AND product_id = ?',
            [($site ?? $this->data->depotA)->getId()->toBinary(), $this->data->produits[$name]->getId()->toBinary()],
        );

        return [(int) $row['full_crates'], (int) $row['empty_crates']];
    }

    /** Soldes [argent, casiers] d'un client relus en base. */
    protected function soldes(\App\Entity\Customer $client): array
    {
        $row = $this->em()->getConnection()->fetchAssociative('SELECT money_balance, crate_balance FROM dp_customer WHERE id = ?', [$client->getId()->toBinary()]);

        return [(int) $row['money_balance'], (int) $row['crate_balance']];
    }

    protected function compter(string $table, string $where = '1=1', array $params = []): int
    {
        return (int) $this->em()->getConnection()->fetchOne("SELECT COUNT(*) FROM $table WHERE $where", $params);
    }

    protected function whatsapp(): FakeWhatsAppSender
    {
        return static::getContainer()->get(WhatsAppSenderInterface::class);
    }

    /** Ouvre la caisse du vendeur (le caissier doit l'ouvrir avant de vendre). */
    protected function ouvrirCaisse(Client $client, int $openingFloat = 0): array
    {
        $r = $client->request('POST', '/api/cash_sessions', ['json' => ['openingFloat' => $openingFloat]]);
        self::assertResponseStatusCodeSame(201, $r->getContent(false));

        return $r->toArray();
    }

    /** Vente de la maquette : 10 Beaufort + 5 Coca, 12 vides rendus. */
    protected function venteMaquette(array $extra = []): array
    {
        return array_merge([
            'lines' => [
                ['product' => $this->product('Beaufort'), 'quantity' => 10],
                ['product' => $this->product('Coca-Cola'), 'quantity' => 5],
            ],
            'returnedEmpty' => 12,
            'crateMode' => 'pay_deposit',
            'paymentMethod' => 'cash',
        ], $extra);
    }
}
