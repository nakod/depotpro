<?php

namespace App\Service\Payment;

/**
 * Passerelle simulée : toute référence non vide est « réussie » avec le
 * montant attendu, sauf celles commençant par ECHEC ; les tests peuvent
 * imposer des réponses.
 */
class FakeMobileMoneyGateway implements MobileMoneyGatewayInterface
{
    /** @var array<string, array{statut:string, montant:?int}> */
    private array $reponses = [];

    public function imposer(string $reference, string $status, ?int $amount = null): void
    {
        $this->reponses[$reference] = ['status' => $status, 'amount' => $amount];
    }

    public function verifier(string $operateur, string $reference): array
    {
        if (isset($this->reponses[$reference])) {
            return $this->reponses[$reference];
        }
        if ('' === $reference || str_starts_with(strtoupper($reference), 'ECHEC')) {
            return ['status' => 'echoue', 'amount' => null];
        }

        return ['status' => 'reussi', 'amount' => null];
    }
}
