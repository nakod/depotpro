<?php

namespace App\Service;

use App\Entity\Device;
use App\Entity\Site;
use App\Entity\Sequence;
use Doctrine\DBAL\LockMode;
use Doctrine\ORM\EntityManagerInterface;

/**
 * Numérotation sans trou ni doublon (modèle auto-moto NumberingService) : le
 * compteur est lu sous verrou (SELECT … FOR UPDATE) dans la transaction de
 * l'écriture ; un numéro tiré pour une écriture qui échoue est rendu avec elle.
 *
 * Tickets : préfixe de l'appareil + compteur (C1-000231). Un appareil hors
 * ligne tire ses numéros lui-même : le serveur garde le plus grand reçu.
 */
class NumberingService
{
    public function __construct(private readonly EntityManagerInterface $em)
    {
    }

    /** R-000001, I-000001, V-000001… */
    public function next(Site $site, string $name, string $prefixe): string
    {
        $sequence = $this->em->getRepository(Sequence::class)->findOneBy(['site' => $site, 'name' => $name]);
        if (null === $sequence) {
            $sequence = new Sequence($site, $name);
            $this->em->persist($sequence);
            $this->em->flush();
        }
        $this->em->refresh($sequence, LockMode::PESSIMISTIC_WRITE);
        $value = $sequence->next();
        $this->em->flush();

        return \sprintf('%s-%06d', $prefixe, $value);
    }

    /** Numéro de ticket tiré par le serveur (vente en ligne). */
    public function ticket(Site $site, ?Device $device): string
    {
        if (null === $device) {
            return $this->next($site, 'ticket_web', 'W');
        }
        $this->em->refresh($device, LockMode::PESSIMISTIC_WRITE);
        $compteur = $device->getLastTicketCounter() + 1;
        $device->setLastTicketCounter($compteur);
        $this->em->flush();

        return \sprintf('%s-%06d', $device->getTicketPrefix(), $compteur);
    }

    /** Numéro tiré hors ligne : le compteur de l'appareil suit le plus grand reçu. */
    public function enregistrerTicketAppareil(?Device $device, string $number): void
    {
        if (null === $device || !preg_match('/^([A-Z0-9]+)-(\d+)$/', $number, $m) || $m[1] !== $device->getTicketPrefix()) {
            return;
        }
        $this->em->refresh($device, LockMode::PESSIMISTIC_WRITE);
        if ((int) $m[2] > $device->getLastTicketCounter()) {
            $device->setLastTicketCounter((int) $m[2]);
        }
    }
}
