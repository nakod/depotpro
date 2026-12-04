<?php

use App\Kernel;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\Tools\SchemaTool;
use Symfony\Component\Dotenv\Dotenv;

require dirname(__DIR__).'/vendor/autoload.php';

if (method_exists(Dotenv::class, 'bootEnv')) {
    (new Dotenv())->bootEnv(dirname(__DIR__).'/.env');
}

if ($_SERVER['APP_DEBUG']) {
    umask(0000);
}

/*
 * Comme auto-moto : la base de test (depotprodb_test) est supprimée puis
 * recréée à partir du mapping Doctrine à chaque lancement. Par sécurité, on
 * refuse toute base dont le nom ne finit pas par _test.
 */
// Cache de test supprimé : les tests tournent sans debug (métadonnées API
// Platform non revalidées), il doit donc être reconstruit à chaque lancement.
(new Symfony\Component\Filesystem\Filesystem())->remove(dirname(__DIR__).'/var/cache/test');
$kernel = new Kernel('test', true);
$kernel->boot();
/** @var EntityManagerInterface $em */
$em = $kernel->getContainer()->get('doctrine')->getManager();
$connection = $em->getConnection();
$params = $connection->getParams();
$name = (string) ($params['dbname'] ?? '');
if (!str_ends_with($name, '_test')) {
    throw new RuntimeException(sprintf('Base de test refusée : "%s" (le nom doit finir par _test).', $name));
}
$server = $params;
unset($server['dbname'], $server['url']);
$admin = Doctrine\DBAL\DriverManager::getConnection($server);
$admin->executeStatement(sprintf('DROP DATABASE IF EXISTS `%s`', $name));
$admin->executeStatement(sprintf('CREATE DATABASE `%s` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci', $name));
$admin->close();
$connection->close();

(new SchemaTool($em))->createSchema($em->getMetadataFactory()->getAllMetadata());
$kernel->shutdown();
