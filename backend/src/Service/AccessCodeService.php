<?php

namespace App\Service;

use App\Entity\RefreshToken;
use App\Entity\User;
use App\Enum\AlertSeverity;
use App\Enum\AlertType;
use App\Logger\Log;
use App\Repository\MembershipRepository;
use App\Repository\UserRepository;
use App\Service\Messaging\WhatsAppSenderInterface;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;

/**
 * Le secret de connexion (modèle Tontine : identifiant + code à 4 chiffres).
 *
 *  - Compte dépôt : CODE à 4 chiffres. Il sert aussi au déverrouillage hors
 *    ligne : son empreinte bcrypt est gardée dans `codePin` et téléchargée
 *    par les appareils du dépôt.
 *  - Compte plateforme (Super-admin, Support) : MOT DE PASSE de 8 caractères
 *    minimum, jamais téléchargé.
 *
 * Cycle : l'administrateur pose un code PROVISOIRE (création ou
 * réinitialisation) → à la connexion suivante, l'API refuse tout tant que
 * l'utilisateur n'a pas choisi son code PERSONNEL (CodeProvisoireGuardSubscriber).
 * Code perdu : l'utilisateur envoie une demande (téléphone ou email), ses
 * responsables sont alertés et lui posent un nouveau code provisoire.
 */
class AccessCodeService
{
    public const LONGUEUR_CODE = 4;
    public const LONGUEUR_MOT_DE_PASSE = 8;

    /**
     * Code provisoire par défaut d'un compte de dépôt (création, réinitialisation).
     * Le compte doit choisir le sien à la première connexion : il ne peut rien
     * faire d'autre avant. Miroir : frontend/src/auth/code.ts (CODE_PROVISOIRE).
     */
    public const CODE_PROVISOIRE = '2508';

    /** Une demande de code au plus par compte dans ce délai (anti-spam). */
    private const DELAI_DEMANDE = 'PT15M';

    public function __construct(
        private readonly UserPasswordHasherInterface $hasher,
        private readonly EntityManagerInterface $em,
        private readonly UserRepository $utilisateurs,
        private readonly MembershipRepository $memberships,
        private readonly AuditLogger $audit,
        private readonly AlertService $alertes,
        private readonly WhatsAppSenderInterface $whatsapp,
        private readonly Log $log,
    ) {
    }

    /**
     * Message d'erreur si le secret ne convient pas au compte, sinon null.
     * $choisi : code choisi par l'utilisateur lui-même (les codes trop
     * simples sont alors refusés ; un code provisoire peut l'être).
     */
    public static function erreurFormat(bool $platform, string $secret, bool $choisi = false): ?string
    {
        if ($platform) {
            return mb_strlen($secret) < self::LONGUEUR_MOT_DE_PASSE ? 'Le mot de passe doit faire au moins 8 caractères.' : null;
        }
        if (1 !== preg_match('/^\d{4}$/', $secret)) {
            return 'Le code doit comporter exactement 4 chiffres.';
        }
        if ($choisi && self::estTropSimple($secret)) {
            return 'Code trop facile à deviner (ex. 0000, 1234) : choisissez-en un autre.';
        }

        return null;
    }

    /** 4 chiffres identiques ou suite (0123, 9876…). */
    public static function estTropSimple(string $code): bool
    {
        $pas = array_map(static fn (int $i) => (int) $code[$i + 1] - (int) $code[$i], range(0, \strlen($code) - 2));

        return 1 === \count(array_unique($pas)) && \in_array($pas[0], [-1, 0, 1], true);
    }

    /**
     * Code provisoire posé par un administrateur (création, réinitialisation).
     * L'ancien secret cesse de valoir partout : déverrouillage hors ligne
     * effacé, sessions ouvertes (jetons de rafraîchissement) révoquées.
     */
    public function definirProvisoire(User $target, string $code, bool $notifier = true): void
    {
        if (null !== ($erreur = self::erreurFormat($target->isPlatform(), $code))) {
            throw new UnprocessableEntityHttpException($erreur);
        }
        $nouveauCompte = null === $target->getPassword();
        $target->setPassword($this->hasher->hashPassword($target, $code));
        $target->setPinHash(null);
        $target->setMustChangePassword(true);
        $target->setCodeRequestedAt(null);
        $target->eraseCredentials();

        if (!$nouveauCompte) {
            $this->revoquerSessions($target);
            $this->audit->journaliser('code.reset', null, null, 'user', $target->getId()->toRfc4122(), null, ['name' => $target->getFullName()]);
        }
        if ($notifier && !$target->isPlatform()) {
            $this->envoyerCodeProvisoire($target, $code, $nouveauCompte);
        }
    }

    /**
     * Code personnel choisi par l'utilisateur (Mon compte, première connexion).
     * À la première connexion (code provisoire), l'ancien code n'est pas
     * redemandé : il vient d'être saisi pour se connecter.
     */
    public function definirPersonnel(User $user, string $newSecret, ?string $oldSecret): void
    {
        $platform = $user->isPlatform();
        $label = $platform ? 'Mot de passe actuel incorrect.' : 'Code actuel incorrect.';
        if (!$user->isMustChangePassword() && !$this->hasher->isPasswordValid($user, (string) $oldSecret)) {
            throw new UnprocessableEntityHttpException($label);
        }
        if (null !== ($erreur = self::erreurFormat($platform, $newSecret, true))) {
            throw new UnprocessableEntityHttpException($erreur);
        }
        if ($user->isMustChangePassword() && $this->hasher->isPasswordValid($user, $newSecret)) {
            throw new UnprocessableEntityHttpException($platform ? 'Choisissez un mot de passe différent du provisoire.' : 'Choisissez un code différent du code provisoire.');
        }

        $user->setPassword($this->hasher->hashPassword($user, $newSecret));
        // bcrypt : vérifiable dans le navigateur (bcryptjs) sans réseau.
        $user->setPinHash($platform ? null : password_hash($newSecret, \PASSWORD_BCRYPT, ['cost' => 10]));
        $user->setMustChangePassword(false);
        $user->touch();
        $this->audit->journaliser($platform ? 'password.change' : 'code.change', $user, null, 'user', $user->getId()->toRfc4122());
    }

    /**
     * Code perdu : la demande part vers les responsables du compte (alerte
     * dans chacun de ses dépôts ; le Super-admin voit toutes les demandes).
     * Ne dit jamais si le compte existe : la réponse publique est la même.
     */
    public function demander(string $identifier): void
    {
        $user = '' !== trim($identifier) ? $this->utilisateurs->findOneByIdentifiant($identifier) : null;
        if (null === $user || !$user->isActive()) {
            $this->log->audit('Demande de code pour un compte inconnu ou inactif', ['identifier' => $identifier]);

            return;
        }
        $recente = $user->getCodeRequestedAt();
        if (null !== $recente && $recente > (new \DateTimeImmutable())->sub(new \DateInterval(self::DELAI_DEMANDE))) {
            return;
        }

        $user->setCodeRequestedAt(new \DateTimeImmutable());
        $contact = $user->getPhone() ?? $user->getEmail();
        $sites = [];
        foreach ($this->memberships->findActifsPour($user) as $m) {
            if (null !== $m->getSite()) {
                $sites[$m->getSite()->getId()->toRfc4122()] = $m->getSite();
            } else {
                foreach ($this->em->getRepository(\App\Entity\Site::class)->findBy(['company' => $m->getCompany()]) as $site) {
                    $sites[$site->getId()->toRfc4122()] = $site;
                }
            }
        }
        foreach ($sites as $site) {
            $this->alertes->creer($site, AlertType::CODE_REQUEST, AlertSeverity::WARNING,
                \sprintf("%s (%s) a perdu son code et demande un code provisoire : Utilisateurs → Réinitialiser le code.", $user->getFullName(), $contact),
                'user', $user->getId()->toRfc4122());
        }
        $this->audit->journaliser('code.request', $user, null, 'user', $user->getId()->toRfc4122());
        $this->em->flush();
    }

    /** Les jetons de rafraîchissement du compte : ses sessions ouvertes se ferment à l'expiration du jeton (1 h au plus). */
    private function revoquerSessions(User $user): void
    {
        $identifiants = array_values(array_filter([$user->getPhone(), $user->getEmail()]));
        if ([] === $identifiants) {
            return;
        }
        $this->em->createQueryBuilder()->delete(RefreshToken::class, 'r')
            ->where('r.username IN (:ids)')->setParameter('ids', $identifiants)
            ->getQuery()->execute();
    }

    private function envoyerCodeProvisoire(User $user, string $code, bool $nouveauCompte): void
    {
        if (null === $user->getPhone()) {
            return;
        }
        $texte = $nouveauCompte
            ? \sprintf('DépôtPro : votre compte est créé. Identifiant : %s · code provisoire : %s. Vous choisirez votre code personnel à la première connexion.', $user->getPhone(), $code)
            : \sprintf('DépôtPro : votre code a été réinitialisé. Code provisoire : %s. Vous choisirez un nouveau code à la connexion.', $code);
        try {
            $this->whatsapp->envoyer($user->getPhone(), $texte);
        } catch (\Throwable $e) {
            // L'administrateur communique alors le code lui-même : l'échec d'envoi ne bloque pas.
            $this->log->audit('Envoi WhatsApp du code provisoire impossible', ['user' => $user->getId()->toRfc4122(), 'erreur' => $e->getMessage()]);
        }
    }
}
