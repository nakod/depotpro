<?php

namespace App\Tests\Functional;

use App\Tests\Fixtures\TestData;
use Symfony\Bundle\FrameworkBundle\Console\Application;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Tester\CommandTester;

/**
 * app:admin:reset-password : secours d'un compte plateforme qui a perdu son
 * mot de passe (pas de « Code oublié » pour l'équipe DépôtPro).
 */
class ResetAdminPasswordCommandTest extends AppApiTestCase
{
    private function lancer(array $arguments): CommandTester
    {
        $tester = new CommandTester((new Application(static::$kernel ?? static::bootKernel()))->find('app:admin:reset-password'));
        $tester->execute($arguments, ['interactive' => false]);

        return $tester;
    }

    public function testMotDePasseProvisoireSurUnSuperAdmin(): void
    {
        $tester = $this->lancer(['identifier' => '90 00 00 01', 'password' => 'Secours-2026']);
        self::assertSame(Command::SUCCESS, $tester->getStatusCode());

        $client = static::createClient();
        // L'ancien mot de passe ne vaut plus.
        $client->request('POST', '/api/auth/login', ['json' => ['username' => TestData::ADMIN, 'password' => TestData::PASSWORD, 'platform' => true]]);
        self::assertResponseStatusCodeSame(401);
        // Le provisoire ouvre la session, avec changement obligatoire.
        $login = $client->request('POST', '/api/auth/login', ['json' => ['username' => TestData::ADMIN, 'password' => 'Secours-2026', 'platform' => true]])->toArray();
        self::assertTrue($login['mustChangePassword']);
        self::assertSame(1, $this->compter('dp_audit_log', "action = 'code.reset'"));
    }

    public function testRefuseUnCompteDeDepotEtUnInconnu(): void
    {
        self::assertSame(Command::FAILURE, $this->lancer(['identifier' => TestData::GERANT, 'password' => 'Secours-2026'])->getStatusCode());
        self::assertSame(Command::FAILURE, $this->lancer(['identifier' => 'personne@exemple.bj', 'password' => 'Secours-2026'])->getStatusCode());
    }

    public function testRefuseUnMotDePasseTropCourt(): void
    {
        self::assertSame(Command::FAILURE, $this->lancer(['identifier' => TestData::SUPPORT, 'password' => 'court'])->getStatusCode());
    }
}
