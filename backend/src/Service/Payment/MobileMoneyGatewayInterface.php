<?php

namespace App\Service\Payment;

/**
 * Vérification des paiements mobile money (MTN MoMo, Moov Money) par la
 * passerelle PayConnect (modèle mimmo PaymentGatewayInterface).
 */
interface MobileMoneyGatewayInterface
{
    /**
     * Statut d'une transaction chez l'opérateur.
     *
     * @return array{statut: 'reussi'|'echoue'|'inconnu', montant: ?int}
     */
    public function verifier(string $operateur, string $reference): array;
}
