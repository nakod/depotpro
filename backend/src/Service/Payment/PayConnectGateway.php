<?php

namespace App\Service\Payment;

use Symfony\Contracts\HttpClient\HttpClientInterface;

/**
 * Passerelle réelle : PayConnect (notre passerelle MTN MoMo / Moov), plutôt
 * qu'un appel direct à l'opérateur (modèle mimmo PayConnectGateway).
 * GET {MOMO_API_URL}/transactions/{operateur}/{reference}.
 */
class PayConnectGateway implements MobileMoneyGatewayInterface
{
    public function __construct(
        private readonly HttpClientInterface $http,
        private readonly string $url,
        private readonly string $key,
    ) {
    }

    public function verifier(string $operateur, string $reference): array
    {
        $response = $this->http->request('GET', rtrim($this->url, '/').'/transactions/'.rawurlencode($operateur).'/'.rawurlencode($reference), [
            'headers' => ['X-Api-Key' => $this->key, 'Accept' => 'application/json'],
            'timeout' => 15,
        ]);
        if (404 === $response->getStatusCode()) {
            return ['status' => 'inconnu', 'amount' => null];
        }
        $data = $response->toArray(false);
        $status = match (strtoupper((string) ($data['status'] ?? ''))) {
            'SUCCESSFUL', 'SUCCESS', 'PAID' => 'reussi',
            'FAILED', 'REJECTED', 'CANCELLED' => 'echoue',
            default => 'inconnu',
        };

        return ['status' => $status, 'amount' => isset($data['amount']) ? (int) $data['amount'] : null];
    }
}
