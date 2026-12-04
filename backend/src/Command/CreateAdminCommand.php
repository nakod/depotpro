<?php

namespace App\Command;

use App\Entity\User;
use App\Repository\UserRepository;
use App\Service\AccessCodeService;
use App\Service\PhoneService;
use App\Utils\Base;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputArgument;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;

/**
 * Compte de l'équipe DépôtPro (modèle mimmo CreateAdminCommand) : Super-admin,
 * ou Support avec --support. Il se connecte sur /admin/connexion, par téléphone
 * ou par email, avec ce mot de passe. Idempotente : un compte plateforme
 * existant (même téléphone ou même email) est mis à jour.
 *
 * Usage : app:admin:create <nom> <prénom> <email> <téléphone> <mot de passe> [--support]
 * Un champ absent est demandé (mot de passe masqué).
 */
#[AsCommand(name: 'app:admin:create', description: 'Crée (ou met à jour) un compte Super-admin ou Support : nom, prénom, email, téléphone, mot de passe.')]
class CreateAdminCommand extends Command
{
    public function __construct(
        private readonly UserRepository $utilisateurs,
        private readonly EntityManagerInterface $em,
        private readonly UserPasswordHasherInterface $hasher,
        private readonly PhoneService $telephones,
    ) {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this->addArgument('name', InputArgument::OPTIONAL, 'Nom')
            ->addArgument('first-name', InputArgument::OPTIONAL, 'Prénom')
            ->addArgument('email', InputArgument::OPTIONAL, 'Email (identifiant de connexion)')
            ->addArgument('phone', InputArgument::OPTIONAL, 'Téléphone au format international, ex. +22990000001 (identifiant de connexion)')
            ->addArgument('password', InputArgument::OPTIONAL, 'Mot de passe (8 caractères minimum)')
            ->addOption('support', null, InputOption::VALUE_NONE, 'Compte Support (ROLE_IMPERSONATOR) au lieu de Super-admin');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        $support = (bool) $input->getOption('support');
        $io->title($support ? 'Compte Support' : 'Compte Super-admin');

        $name = $this->champ($io, $input, 'name', 'Nom', fn (string $v) => '' === $v ? 'Le nom est obligatoire.' : null);
        $firstName = $this->champ($io, $input, 'first-name', 'Prénom', fn (string $v) => '' === $v ? 'Le prénom est obligatoire.' : null);
        $email = mb_strtolower($this->champ($io, $input, 'email', 'Email', fn (string $v) => false === filter_var($v, \FILTER_VALIDATE_EMAIL) ? 'Email invalide.' : null));
        $phone = $this->champ($io, $input, 'phone', 'Téléphone (ex. +22990000001)', fn (string $v) => $this->telephones->erreur(Base::normaliserTelephone($v)) ?? (str_starts_with(Base::normaliserTelephone($v), '+') ? null : 'Numéro au format international, ex. +22990000001.'));
        $phone = Base::normaliserTelephone($phone);
        $password = $this->champ($io, $input, 'password', 'Mot de passe (8 caractères minimum)', fn (string $v) => AccessCodeService::erreurFormat(true, $v), true);

        // Même compte retrouvé par le téléphone ou par l'email ; deux comptes différents = conflit.
        $parTelephone = $this->utilisateurs->findOneBy(['phone' => $phone]);
        $parEmail = $this->utilisateurs->findOneBy(['email' => $email]);
        if (null !== $parTelephone && null !== $parEmail && $parTelephone !== $parEmail) {
            $io->error('Ce téléphone et cet email appartiennent à deux comptes différents.');

            return Command::FAILURE;
        }
        $user = $parTelephone ?? $parEmail;
        if (null !== $user && !$user->isPlatform()) {
            $io->error('Ce téléphone ou cet email est celui d\'un compte de dépôt : utilisez d\'autres identifiants pour l\'équipe DépôtPro.');

            return Command::FAILURE;
        }

        $creation = null === $user;
        $user ??= new User();
        $user->setName($name)
            ->setFirstName($firstName)
            ->setEmail($email)
            ->setPhone($phone)
            ->setRoles([$support ? 'ROLE_IMPERSONATOR' : 'ROLE_SUPER_ADMIN'])
            ->setActive(true);
        $user->setPassword($this->hasher->hashPassword($user, $password));
        $this->em->persist($user);
        $this->em->flush();

        $io->success(\sprintf('%s %s : %s %s, %s, %s. Connexion sur /admin/connexion.', $support ? 'Support' : 'Super-admin', $creation ? 'créé' : 'mis à jour', $firstName, $name, $email, $phone));

        return Command::SUCCESS;
    }

    /**
     * Valeur d'un argument, demandée si elle manque (et revalidée).
     *
     * @param callable(string): ?string $erreur message d'erreur, ou null si la valeur convient
     */
    private function champ(SymfonyStyle $io, InputInterface $input, string $argument, string $question, callable $erreur, bool $masque = false): string
    {
        $valeur = trim((string) $input->getArgument($argument));
        if ('' !== $valeur && null === ($message = $erreur($valeur))) {
            return $valeur;
        }
        if ('' !== $valeur) {
            $io->warning($message);
        }
        if (!$input->isInteractive()) {
            throw new \InvalidArgumentException(\sprintf('« %s » manquant ou invalide.', $question));
        }
        $valider = static function (?string $v) use ($erreur): string {
            $v = trim((string) $v);
            if (null !== ($m = $erreur($v))) {
                throw new \RuntimeException($m);
            }

            return $v;
        };

        return $masque ? $io->askHidden($question, $valider) : $io->ask($question, null, $valider);
    }
}
