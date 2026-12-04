<?php

namespace App\Service\Messaging;

use App\Logger\Log;
use Symfony\Contracts\HttpClient\HttpClientInterface;

/**
 * Envoi réel par une passerelle HTTP (moteur WhatsApp maison ou WhatsApp
 * Business API derrière un relais) : POST {to, message} avec jeton Bearer.
 * Le choix du fournisseur reste à valider (PLAN-PAR-LOTS §3, point 6).
 */
class HttpWhatsAppSender implements WhatsAppSenderInterface
{
    public function __construct(
        private readonly HttpClientInterface $http,
        private readonly Log $log,
        private readonly string $url,
        private readonly string $token,
    ) {
    }

    public function envoyer(string $number, string $message): void
    {
        $response = $this->http->request('POST', $this->url, [
            'auth_bearer' => $this->token,
            'json' => ['to' => $number, 'message' => $message],
            'timeout' => 15,
        ]);
        $code = $response->getStatusCode();
        $this->log->whatsapp($number.' : '.$message, ['http' => $code]);
        if ($code >= 300) {
            throw new \RuntimeException(\sprintf('Envoi WhatsApp refusé (HTTP %d).', $code));
        }
    }
}
