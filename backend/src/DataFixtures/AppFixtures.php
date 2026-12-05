<?php

namespace App\DataFixtures;

use App\Dto\CountLineInput;
use App\Dto\SaleLineInput;
use App\Dto\PurchaseReceiptInput;
use App\Dto\SaleInput;
use App\Entity\Subscription;
use App\Entity\Company;
use App\Entity\Device;
use App\Entity\Customer;
use App\Entity\Site;
use App\Entity\Supplier;
use App\Entity\Membership;
use App\Entity\StockMovement;
use App\Entity\Category;
use App\Entity\Product;
use App\Entity\SiteProduct;
use App\Entity\SupportAssignment;
use App\Entity\User;
use App\Utils\CountryReference;
use App\Enum\CompanyStatus;
use App\Enum\Shift;
use App\Enum\CrateMode;
use App\Enum\PaymentMethod;
use App\Enum\Plan;
use App\Enum\MemberRole;
use App\Enum\SubscriptionStatus;
use App\Enum\CustomerType;
use App\Enum\LedgerEntryType;
use App\Enum\StockMovementType;
use App\Security\UserProvider;
use App\Service\CashService;
use App\Service\CustomerLedgerService;
use App\Service\PurchaseReceiptService;
use App\Service\SaleService;
use Doctrine\Bundle\FixturesBundle\Fixture;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\Persistence\ObjectManager;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;
use Symfony\Component\Security\Core\Authentication\Token\Storage\TokenStorageInterface;
use Symfony\Component\Security\Core\Authentication\Token\UsernamePasswordToken;
use Symfony\Component\Uid\Uuid;

/**
 * Données de démonstration : un compte par rôle (code commun pour les comptes
 * dépôt, mot de passe pour la plateforme), deux dépôts pour le propriétaire, produits et clients de la
 * maquette (../template/assets/app.js), une semaine de ventes réalistes
 * passées par les vrais services (stocks, soldes et caisses cohérents).
 *
 * Comptes : voir README.md § Comptes de démonstration.
 */
class AppFixtures extends Fixture
{
    public const MOT_DE_PASSE = 'DepotPro2026!';
    /** Code à 4 chiffres commun aux comptes dépôt (connexion et déverrouillage hors ligne). */
    public const CODE = '2580';

    /** Appareils aux identifiants fixes (pratique pour la PWA en développement). */
    public const APPAREIL_CAISSE = '01938a00-0000-7000-8000-000000000c01';
    public const APPAREIL_MAGASIN = '01938a00-0000-7000-8000-000000000a01';

    /** Produits de la maquette : nom, format, catégorie, unités, consigné, couleurs, abréviation, prix vente, prix achat, pleins, vides, seuil. */
    private const PRODUITS = [
        ['La Béninoise', '65 cl · casier 12', 'beer', 12, true, '#FDECEA', '#B42318', 'LB', 6600, 5900, 38, 142, 100],
        ['Beaufort', '65 cl · casier 12', 'beer', 12, true, '#E7F0FA', '#1D5FA8', 'BF', 7800, 7000, 412, 96, 120],
        ['Castel', '65 cl · casier 12', 'beer', 12, true, '#FBF0DF', '#9A5800', 'CS', 7200, 6450, 265, 88, 100],
        ['Guinness', '33 cl · casier 24', 'beer', 24, true, '#EDEAE6', '#3B2F24', 'GU', 14400, 13000, 184, 61, 60],
        ['Malta Guinness', '33 cl · casier 24', 'soft_drink', 24, true, '#F1EAF7', '#6B3FA0', 'MG', 9600, 8600, 96, 40, 50],
        ['Coca-Cola', '30 cl · casier 24', 'soda', 24, true, '#FDECEA', '#B42318', 'CC', 6000, 5300, 54, 118, 80],
        ['Top Ananas', '30 cl · casier 24', 'soda', 24, true, '#FEF6D8', '#8A6100', 'TA', 5400, 4800, 147, 67, 60],
        ['Eau minérale', '1,5 L · pack 6', 'water', 6, false, '#E3F3EC', '#0F7B5F', 'EM', 2700, 2300, 220, 0, 80],
    ];

    /** Clients de la maquette : nom, type, quartier, téléphone, dette, emballages, plafond, retard (jours). */
    private const CLIENTS = [
        ['Maquis Le Bon Coin', 'maquis', 'Fifadji', '+2290197000001', 845000, 64, 800000, 18],
        ['Bar La Détente', 'bar', 'Houéyiho', '+2290196000002', 612500, 41, 1000000, 6],
        ['Hôtel Les Cocotiers', 'hotel', 'Haie Vive', '+2290195000003', 540000, 0, 2000000, 0],
        ['Buvette Chez Tantie Rose', 'refreshment_stand', 'Vèdoko', '+2290194000004', 398000, 37, 400000, 12],
        ['Supérette Akpakpa', 'shop', 'Akpakpa', '+2290193000005', 327000, 22, 600000, 3],
        ['Maquis Le Palmier', 'maquis', 'Agla', '+2290192000006', 284500, 29, 500000, 9],
        ['Bar Le Rendez-vous', 'bar', 'Cadjèhoun', '+2290191000007', 236000, 18, 500000, 0],
        ['Traiteur Saveurs du Sud', 'events', 'Fidjrossè', '+2290190000008', 222000, 54, 700000, 4],
    ];

    public function __construct(
        private readonly UserPasswordHasherInterface $hasher,
        private readonly TokenStorageInterface $tokens,
        private readonly UserProvider $userProvider,
        private readonly SaleService $ventes,
        private readonly CashService $caisse,
        private readonly PurchaseReceiptService $receptions,
        private readonly CustomerLedgerService $ledger,
    ) {
    }

    public function load(ObjectManager $manager): void
    {
        /** @var EntityManagerInterface $em */
        $em = $manager;
        mt_srand(2026);

        // --- Compagnie et ses dépôts ---
        $country = CountryReference::create($em);
        $sodebo = (new Company())->setName('Sodébo Distribution')->setCountry($country['BJ'])
            ->setLegalId('3202312345678')->setTradeRegister('RB/COT/23 B 12345')->setCurrency('XOF')
            ->setAddress('Cotonou, zone industrielle')->setPhone('+2290121666666')->setEmail('contact@sodebo.bj');
        $em->persist($sodebo);
        $fifadji = (new Site())->setCompany($sodebo)->setCountry($country['BJ'])->setName('Dépôt Fifadji')->setCity('Cotonou')->setPhone('+2290121000000')->setAddress('Route de l\'aéroport')
            ->setAlertPreferences(['recipients' => ['+2290197112233', '+2290196445566'], 'reportTime' => '23:15']);
        $calavi = (new Site())->setCompany($sodebo)->setCountry($country['BJ'])->setName('Dépôt Calavi')->setCity('Abomey-Calavi')->setPhone('+2290121000001')
            ->setAlertPreferences(['recipients' => ['+2290197112233'], 'reportTime' => '22:30']);
        $em->persist($fifadji);
        $em->persist($calavi);
        $em->persist((new Subscription())->setCompany($sodebo)->setSitesAllowed(5)->setPlan(Plan::PREMIUM)->setStatus(SubscriptionStatus::ACTIVE)->setStartsAt(new \DateTimeImmutable('first day of january this year')));

        // --- Comptes ---
        $admin = $this->compte('Admin', 'DépôtPro', '+22990000001', 'admin@depotpro.bj', ['ROLE_SUPER_ADMIN']);
        $support = $this->compte('Support', 'Aïcha', '+22990000002', 'support@depotpro.bj', ['ROLE_IMPERSONATOR']);
        $proprio = $this->compte('Houngbo', 'Marcel', '+22997000001', 'proprietaire@depotpro.bj');
        $gerant = $this->compte('Kpadonou', 'Arnaud', '+22997000002', null, [], Shift::DAY);
        $vendeuse = $this->compte('Adjovi', 'Grâce', '+22997000003', null, [], Shift::DAY);
        $magasinier = $this->compte('Dossou', 'Rodrigue', '+22997000004', null, [], Shift::EVENING);
        $gerantCalavi = $this->compte('Agossou', 'Sylvie', '+22997000005', null, [], Shift::DAY);
        $vendeurCalavi = $this->compte('Zinsou', 'Paul', '+22997000006', null, [], Shift::DAY);
        // Directeur (tous les sites) et gérant de deux sites (écran « Choisir un site »).
        $directeur = $this->compte('Tossou', 'Bernadette', '+22997000007', 'directrice@depotpro.bj');
        $gerantDeuxSites = $this->compte('Kiki', 'Rachidi', '+22997000008', null, [], Shift::DAY);
        foreach ([$admin, $support, $proprio, $gerant, $vendeuse, $magasinier, $gerantCalavi, $vendeurCalavi, $directeur, $gerantDeuxSites] as $u) {
            $em->persist($u);
        }
        foreach ([
            [$proprio, null, MemberRole::OWNER], [$directeur, null, MemberRole::DIRECTOR],
            [$gerantDeuxSites, $fifadji, MemberRole::MANAGER], [$gerantDeuxSites, $calavi, MemberRole::MANAGER],
            [$gerant, $fifadji, MemberRole::MANAGER], [$vendeuse, $fifadji, MemberRole::SELLER], [$magasinier, $fifadji, MemberRole::STOREKEEPER],
            [$gerantCalavi, $calavi, MemberRole::MANAGER], [$vendeurCalavi, $calavi, MemberRole::SELLER],
        ] as [$u, $d, $r]) {
            $em->persist(new Membership($u, $sodebo, $r, $d));
        }
        $em->persist(new SupportAssignment($support, $fifadji));

        // --- Appareils ---
        $caisse1 = (new Device())->setLabel('Caisse 1')->setTicketPrefix('C1');
        $caisse1->setId(Uuid::fromString(self::APPAREIL_CAISSE))->setSite($fifadji);
        $tablette = (new Device())->setLabel('Tablette magasin')->setTicketPrefix('M1');
        $tablette->setId(Uuid::fromString(self::APPAREIL_MAGASIN))->setSite($fifadji);
        $caisseCalavi = (new Device())->setLabel('Caisse Calavi')->setTicketPrefix('K1');
        $caisseCalavi->setSite($calavi);
        foreach ([$caisse1, $tablette, $caisseCalavi] as $a) {
            $em->persist($a);
        }

        // --- Fournisseurs (niveau compagnie) ---
        $sobebra = (new Supplier())->setName('SOBEBRA')->setPhone('+2290121331122')->setDeliveryDays('lundi, jeudi');
        $sobebra->setCompany($sodebo);
        $em->persist($sobebra);
        $em->flush();

        // --- Catégories communes et produits génériques, catalogue de chaque dépôt ---
        $categories = [];
        $ordreCat = 0;
        foreach (['beer' => 'Bières', 'soft_drink' => 'Sans alcool', 'soda' => 'Sucreries', 'water' => 'Eau'] as $slug => $label) {
            $c = $em->getRepository(Category::class)->findOneBy(['slug' => $slug]);
            if (null === $c) {
                $c = (new Category())->setLabel($label)->setSlug($slug)->setSortOrder((++$ordreCat) * 10);
                $em->persist($c);
            }
            $categories[$slug] = $c;
        }
        $produits = [];
        $ilYaUnMois = new \DateTimeImmutable('-30 days 06:00');
        foreach (self::PRODUITS as [$name, $format, $cat, $unites, $deposit, $c1, $c2, $ab, $pv, $pa, $fullCrates, $emptyCrates, $seuil]) {
            $p = (new Product())->setName($name)->setFormat($format)->setCategory($categories[$cat])->setUnitsPerCrate($unites)
                ->setDeposit($deposit)->setColor($c1)->setTextColor($c2)->setAbbreviation($ab);
            $em->persist($p);
            $produits[$name] = $p;
            foreach ([[$fifadji, 1.0], [$calavi, 0.4]] as [$d, $ratio]) {
                // Stock de départ : la maquette + ce que la semaine de ventes simulée va consommer.
                $initPleins = (int) round(($fullCrates + 140) * $ratio);
                $initVides = $deposit ? (int) round($emptyCrates * $ratio) : 0;
                $fiche = (new SiteProduct())->setSite($d)->setProduct($p)->setSalePrice($pv)->setPurchasePrice($pa)
                    ->setAlertThreshold((int) round($seuil * max($ratio, 0.5)));
                $fiche->overwrite($initPleins, $initVides);
                $em->persist($fiche);
                $m = (new StockMovement($d, $fiche, StockMovementType::OPENING, $initPleins, $initVides))
                    ->setLabel('Stock initial')->setOccurredAt($ilYaUnMois)->setReceivedAt($ilYaUnMois)->setUser($gerant);
                $em->persist($m);
            }
        }
        $em->flush();

        // --- Clients de la maquette (soldes de départ = écritures d'ajustement datées) ---
        $clients = [];
        foreach (self::CLIENTS as [$name, $type, $district, $tel, $dette, $emb, $plafond, $retard]) {
            $c = (new Customer())->setName($name)->setType(CustomerType::from($type))->setDistrict($district)->setPhone($tel)->setCreditLimit($plafond);
            $c->setCompany($sodebo);
            $em->persist($c);
            $clients[$name] = [$c, $dette, $emb, $retard];
        }
        foreach ([['Maquis Chez Bob', 'maquis', 'Calavi Kpota', 300000], ['Bar Le Campus', 'bar', 'Calavi Zogbadjè', 250000]] as [$name, $type, $q, $plafond]) {
            $c = (new Customer())->setName($name)->setType(CustomerType::from($type))->setDistrict($q)->setCreditLimit($plafond)->setCompany($sodebo);
            $em->persist($c);
        }
        $em->flush();

        // --- Opérations réelles (services) : connexion simulée du personnel ---
        $this->connecter($gerant, $fifadji);
        foreach ($clients as [$c, $dette, $emb, $retard]) {
            $date = new \DateTimeImmutable(\sprintf('-%d days 10:00', max($retard, 1)));
            if ($dette > 0) {
                $this->ledger->ecrire($c, LedgerEntryType::ADJUSTMENT, $dette, 0, 'reprise', null, 'Reprise du solde (ancien cahier)', $date);
            }
            if ($emb > 0) {
                $this->ledger->ecrire($c, LedgerEntryType::ADJUSTMENT, 0, $emb, 'reprise', null, 'Reprise des emballages dus', $date);
            }
        }
        $em->flush();

        // Une semaine de ventes à Fifadji (vendeuse, Caisse 1).
        $this->connecter($vendeuse, $fifadji, $caisse1);
        $listeClients = array_column(array_values($clients), 0);
        $noms = array_keys($produits);
        for ($j = 6; $j >= 0; --$j) {
            $jour = new \DateTimeImmutable("-$j days");
            $ouverture = $jour->setTime(7, 5);
            $session = $this->caisse->ouvrir(50000, null, $ouverture);
            $nbVentes = 0 === $j ? 6 : 8 + mt_rand(0, 5);
            for ($k = 0; $k < $nbVentes; ++$k) {
                $heure = $jour->setTime(8 + intdiv($k * 10, $nbVentes), mt_rand(0, 59));
                if (0 === $j && $heure > new \DateTimeImmutable()) {
                    $heure = (new \DateTimeImmutable())->modify('-'.(10 * ($nbVentes - $k)).' minutes');
                }
                $in = new SaleInput();
                $in->occurredAt = $heure;
                $in->cashSession = $session;
                $comptoir = 0 === mt_rand(0, 3);
                $in->customer = $comptoir ? null : $listeClients[mt_rand(0, \count($listeClients) - 1)];
                $consignes = 0;
                foreach ((array) array_rand($noms, mt_rand(1, 3)) as $i) {
                    $l = new SaleLineInput();
                    $l->product = $produits[$noms[$i]];
                    $l->quantity = $comptoir ? mt_rand(1, 4) : mt_rand(3, 12);
                    $in->lines[] = $l;
                    $consignes += $l->product->isDeposit() ? $l->quantity : 0;
                }
                $in->returnedEmpty = max(0, $consignes - mt_rand(0, 3));
                $mode = $comptoir ? [PaymentMethod::CASH, PaymentMethod::CASH, PaymentMethod::MTN_MOMO, PaymentMethod::MOOV_MONEY][mt_rand(0, 3)]
                    : [PaymentMethod::CASH, PaymentMethod::MTN_MOMO, PaymentMethod::CREDIT, PaymentMethod::BANK_TRANSFER, PaymentMethod::CASH][mt_rand(0, 4)];
                $in->paymentMethod = $mode;
                if ($mode->isMobileMoney()) {
                    $in->externalReference = 'MP'.$heure->format('ymdHi').mt_rand(100, 999);
                }
                $in->crateMode = !$comptoir && 0 === mt_rand(0, 2) ? CrateMode::ON_ACCOUNT : CrateMode::PAY_DEPOSIT;
                if (PaymentMethod::CREDIT === $mode && $in->customer->getMoneyBalance() > $in->customer->getCreditLimit() * 0.8) {
                    $in->paymentMethod = PaymentMethod::CASH;
                }
                $this->ventes->creer($in, true);
            }
            if ($j > 0) {
                $this->caisse->recalculer($session);
                $discrepancy = [0, 0, 0, -2500, 1000][mt_rand(0, 4)];
                $this->caisse->close($session, $session->getExpectedCash() + $discrepancy, 0 !== $discrepancy ? 'Erreur de rendu monnaie' : null, $jour->setTime(19, 10));
            }
            $em->flush();
        }

        // Une réception comptée par le magasinier, en attente de validation (maquette appro.html).
        $this->connecter($magasinier, $fifadji, $tablette);
        $in = new PurchaseReceiptInput();
        $in->supplier = $sobebra;
        $in->deliveryNoteNumber = '48214';
        $in->truckPlate = 'BJ 4521 RB';
        $in->returnedEmpty = 270;
        foreach ([['La Béninoise', 150], ['Castel', 78], ['Malta Guinness', 40]] as [$name, $q]) {
            $l = new CountLineInput();
            $l->product = $produits[$name];
            $l->quantity = $q;
            $in->lines[] = $l;
        }
        $this->receptions->compter($in);

        $em->flush();
        $this->tokens->setToken(null);
    }

    private function compte(string $name, string $firstName, string $phone, ?string $email, array $roles = [], ?Shift $shift = null): User
    {
        $u = (new User())->setName($name)->setFirstName($firstName)->setPhone($phone)->setEmail($email)->setRoles($roles)->setShift($shift);
        if ($u->isPlatform()) {
            $u->setPassword($this->hasher->hashPassword($u, self::MOT_DE_PASSE));
        } else {
            $u->setPassword($this->hasher->hashPassword($u, self::CODE));
            $u->setPinHash(password_hash(self::CODE, \PASSWORD_BCRYPT, ['cost' => 10]));
        }

        return $u;
    }

    private function connecter(User $u, Site $site, ?Device $device = null): void
    {
        $this->userProvider->activerContexte($u, null, $site->getId());
        $u->setActiveDevice($device);
        $this->tokens->setToken(new UsernamePasswordToken($u, 'main', $u->getRoles()));
    }
}
