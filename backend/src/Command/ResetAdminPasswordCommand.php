<?php

namespace App\Command;

use App\Repository\UserRepository;
use App\Service\AccessCodeService;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputArgument;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;

/**
 * Secours d'un compte de l'équipe DépôtPro (Super-admin, Support) qui a perdu
 * son mot de passe : « Code oublié » alerte les responsables d'un dépôt, et un
 * compte plateforme n'en a pas. Seul l'accès au serveur permet donc de le
 * débloquer.
 *
 * Le mot de passe posé est PROVISOIRE (comme une réinitialisation depuis
 * l'application) : sessions ouvertes révoquées, nouveau mot de passe exigé à
 * la connexion suivante, réinitialisation inscrite au journal d'audit.
 *
 * Usage : app:admin:reset-password <téléphone ou email> [mot de passe provisoire]
 * Mot de passe absent : il est demandé (saisie masquée).
 */
#[AsCommand(name: 'app:admin:reset-password', description: 'Pose un mot de passe provisoire sur un compte Super-admin ou Support (téléphone ou email).')]
class ResetAdminPasswordCommand extends Command
{
    public function __construct(
        private readonly UserRepository $utilisateurs,
        private readonly AccessCodeService $codes,
        private readonly EntityManagerInterface $em,
    ) {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this->addArgument('identifier', InputArgument::REQUIRED, 'Téléphone (ex. +22990000001) ou email du compte')
            ->addArgument('password', InputArgument::OPTIONAL, 'Mot de passe provisoire (8 caractères minimum)');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        $user = $this->utilisateurs->findOneByIdentifiant((string) $input->getArgument('identifier'));
        if (null === $user) {
            $io->error('Aucun compte avec ce téléphone ou cet email.');

            return Command::FAILURE;
        }
        if (!$user->isPlatform()) {
            $io->error('C\'est un compte de dépôt : son code se réinitialise dans l\'application (Utilisateurs → Réinitialiser le code).');

            return Command::FAILURE;
        }
        if (!$user->isActive()) {
            $io->error('Ce compte est désactivé : réactivez-le d\'abord (app:admin:create le réactive).');

            return Command::FAILURE;
        }

        $password = trim((string) $input->getArgument('password'));
        if ('' === $password) {
            if (!$input->isInteractive()) {
                $io->error('Mot de passe provisoire manquant.');

                return Command::FAILURE;
            }
            $password = (string) $io->askHidden('Mot de passe provisoire (8 caractères minimum)', static function (?string $v): string {
                $v = trim((string) $v);
                if (null !== ($m = AccessCodeService::erreurFormat(true, $v))) {
                    throw new \RuntimeException($m);
                }

                return $v;
            });
        }
        if (null !== ($erreur = AccessCodeService::erreurFormat(true, $password))) {
            $io->error($erreur);

            return Command::FAILURE;
        }

        $this->codes->definirProvisoire($user, $password);
        $this->em->flush();

        $io->success(\sprintf('Mot de passe provisoire posé pour %s (%s). Connexion sur /admin/connexion ; un nouveau mot de passe sera demandé.', $user->getFullName(), $user->getPhone() ?? $user->getEmail()));

        return Command::SUCCESS;
    }
}
