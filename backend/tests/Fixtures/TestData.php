<?php

namespace App\Tests\Fixtures;

use App\Entity\Device;
use App\Entity\Company;
use App\Entity\Customer;
use App\Entity\Site;
use App\Entity\Supplier;
use App\Entity\Membership;
use App\Entity\StockMovement;
use App\Entity\Category;
use App\Entity\Product;
use App\Entity\SiteProduct;
use App\Entity\SupportAssignment;
use App\Entity\Country;
use App\Entity\User;
use App\Utils\CountryReference;
use App\Enum\Shift;
use App\Enum\MemberRole;
use App\Enum\CustomerType;
use App\Enum\StockMovementType;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Uid\Uuid;

/**
 * Jeu de test : deux dépôts (A = Fifadji, B = Calavi) pour l'isolation, un
 * compte par rôle, les produits et prix de la maquette, un stock connu.
 */
final class TestData
{
    /** Mot de passe des comptes plateforme (Super-admin, Support). */
    public const PASSWORD = 'motdepasse-test';
    /** Code à 4 chiffres des comptes dépôt (connexion et déverrouillage hors ligne). */
    public const CODE = '2580';

    public const ADMIN = '+22990000001';
    public const SUPPORT = '+22990000002';
    public const SUPPORT_B = '+22990000003';
    public const PROPRIO = '+22997000001';
    public const GERANT = '+22997000002';
    public const VENDEUR = '+22997000003';
    public const MAGASINIER = '+22997000004';
    public const GERANT_B = '+22997000005';
    public const VENDEUR_B = '+22997000006';
    public const VENDEUR2 = '+22997000007';

    public const CAISSE = '01938a00-0000-7000-8000-000000000c01';
    public const APPAREIL_INACTIF = '01938a00-0000-7000-8000-000000000d09';

    public Company $company;
    public Site $depotA;
    public Site $depotB;
    /** @var array<string, Pays> */
    public array $country = [];
    /** @var array<string, Utilisateur> */
    public array $users = [];
    /** @var array<string, Produit> */
    public array $produits = [];
    /** @var array<string, Category> */
    public array $categories = [];
    public Customer $bonCoin;
    public Customer $palmier;
    public Customer $clientB;
    public Supplier $sobebra;
    public Device $caisse;
    public Device $appareilInactif;

    /** Stock initial du dépôt A [pleins, vides]. */
    public const STOCK = [
        'Beaufort' => [412, 96], 'Coca-Cola' => [54, 118], 'La Béninoise' => [38, 142], 'Castel' => [265, 88],
        'Guinness' => [184, 61], 'Malta Guinness' => [96, 40], 'Eau minérale' => [220, 0],
    ];

    /** Secret de connexion d'un compte : mot de passe (plateforme) ou code (dépôt). */
    public static function secret(string $phone): string
    {
        return \in_array($phone, [self::ADMIN, self::SUPPORT, self::SUPPORT_B], true) ? self::PASSWORD : self::CODE;
    }

    public static function load(EntityManagerInterface $em): self
    {
        $d = new self();
        $hash = password_hash(self::PASSWORD, \PASSWORD_BCRYPT, ['cost' => 4]);
        $code = password_hash(self::CODE, \PASSWORD_BCRYPT, ['cost' => 4]);

        $d->country = CountryReference::create($em);
        $d->company = (new Company())->setName('DepotPro Test')->setCountry($d->country['BJ'])->setCurrency('XOF');
        $em->persist($d->company);
        $d->depotA = (new Site())->setCompany($d->company)->setCountry($d->country['BJ'])->setName('Dépôt Fifadji')->setCity('Cotonou')->setAlertPreferences(['recipients' => ['+2290197112233'], 'reportTime' => '23:15'])
            ->setShiftHours([]);
        $d->depotB = (new Site())->setCompany($d->company)->setCountry($d->country['BJ'])->setName('Dépôt Calavi')->setCity('Abomey-Calavi')->setShiftHours([]);
        $em->persist($d->depotA);
        $em->persist($d->depotB);

        $comptes = [
            self::ADMIN => ['Admin', ['ROLE_SUPER_ADMIN']],
            self::SUPPORT => ['Support', ['ROLE_IMPERSONATOR']],
            self::SUPPORT_B => ['SupportB', ['ROLE_IMPERSONATOR']],
            self::PROPRIO => ['Houngbo', []],
            self::GERANT => ['Kpadonou', []],
            self::VENDEUR => ['Adjovi', []],
            self::MAGASINIER => ['Dossou', []],
            self::GERANT_B => ['Agossou', []],
            self::VENDEUR_B => ['Zinsou', []],
            self::VENDEUR2 => ['Akpo', []],
        ];
        foreach ($comptes as $tel => [$name, $roles]) {
            $u = (new User())->setName($name)->setFirstName('Test')->setPhone($tel)->setRoles($roles)->setPassword($roles ? $hash : $code)->setPinHash($roles ? null : $code)->setShift(Shift::EVENING);
            $em->persist($u);
            $d->users[$tel] = $u;
        }
        foreach ([
            [self::PROPRIO, null, MemberRole::OWNER],
            [self::GERANT, $d->depotA, MemberRole::MANAGER], [self::VENDEUR, $d->depotA, MemberRole::SELLER],
            [self::MAGASINIER, $d->depotA, MemberRole::STOREKEEPER], [self::GERANT_B, $d->depotB, MemberRole::MANAGER],
            [self::VENDEUR_B, $d->depotB, MemberRole::SELLER], [self::VENDEUR2, $d->depotA, MemberRole::SELLER],
        ] as [$tel, $site, $role]) {
            $em->persist(new Membership($d->users[$tel], $d->company, $role, $site));
        }
        $em->persist(new SupportAssignment($d->users[self::SUPPORT], $d->depotA));
        $em->persist(new SupportAssignment($d->users[self::SUPPORT_B], $d->depotB));

        $d->caisse = (new Device())->setLabel('Caisse 1')->setTicketPrefix('C1');
        $d->caisse->setId(Uuid::fromString(self::CAISSE))->setSite($d->depotA);
        $d->appareilInactif = (new Device())->setLabel('Tablette volée')->setTicketPrefix('T9')->setActive(false);
        $d->appareilInactif->setId(Uuid::fromString(self::APPAREIL_INACTIF))->setSite($d->depotA);
        $em->persist($d->caisse);
        $em->persist($d->appareilInactif);

        $d->sobebra = (new Supplier())->setName('SOBEBRA')->setCompany($d->company);
        $em->persist($d->sobebra);

        $categories = [];
        $ordre = 0;
        foreach (['beer' => 'Bières', 'soft_drink' => 'Sans alcool', 'soda' => 'Sucreries', 'water' => 'Eau'] as $slug => $label) {
            $c = (new Category())->setLabel($label)->setSlug($slug)->setSortOrder((++$ordre) * 10);
            $em->persist($c);
            $categories[$slug] = $c;
            $d->categories[$slug] = $c;
        }
        $hier = new \DateTimeImmutable('-1 day');
        foreach ([
            ['La Béninoise', '65 cl · casier 12', 'beer', true, 6600, 5900],
            ['Beaufort', '65 cl · casier 12', 'beer', true, 7800, 7000],
            ['Castel', '65 cl · casier 12', 'beer', true, 7200, 6450],
            ['Guinness', '33 cl · casier 24', 'beer', true, 14400, 13000],
            ['Malta Guinness', '33 cl · casier 24', 'soft_drink', true, 9600, 8600],
            ['Coca-Cola', '30 cl · casier 24', 'soda', true, 6000, 5300],
            ['Eau minérale', '1,5 L · pack 6', 'water', false, 2700, 2300],
        ] as [$name, $format, $cat, $deposit, $pv, $pa]) {
            $p = (new Product())->setName($name)->setFormat($format)->setCategory($categories[$cat])->setDeposit($deposit);
            $em->persist($p);
            $d->produits[$name] = $p;
            foreach ([$d->depotA, $d->depotB] as $site) {
                [$fullCrates, $emptyCrates] = $site === $d->depotA ? self::STOCK[$name] : [50, 10];
                if (!$deposit) {
                    $emptyCrates = 0;
                }
                $fiche = (new SiteProduct())->setSite($site)->setProduct($p)->setSalePrice($pv)->setPurchasePrice($pa)->setAlertThreshold(20);
                $fiche->overwrite($fullCrates, $emptyCrates);
                $em->persist($fiche);
                $em->persist((new StockMovement($site, $fiche, StockMovementType::OPENING, $fullCrates, $emptyCrates))->setOccurredAt($hier)->setReceivedAt($hier));
            }
        }

        $d->bonCoin = (new Customer())->setName('Maquis Le Bon Coin')->setType(CustomerType::MAQUIS)->setPhone('+2290197000001')->setCreditLimit(800000)->setCompany($d->company);
        $d->palmier = (new Customer())->setName('Maquis Le Palmier')->setType(CustomerType::MAQUIS)->setCreditLimit(500000)->setCompany($d->company);
        $d->clientB = (new Customer())->setName('Bar Le Campus')->setType(CustomerType::BAR)->setCreditLimit(300000)->setCompany($d->company);
        $em->persist($d->bonCoin);
        $em->persist($d->palmier);
        $em->persist($d->clientB);

        $em->flush();

        return $d;
    }

    public function user(string $tel): User
    {
        return $this->users[$tel];
    }
}
