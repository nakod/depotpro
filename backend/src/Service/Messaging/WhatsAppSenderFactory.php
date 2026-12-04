<?php

namespace App\Service\Messaging;

use App\Logger\Log;
use Symfony\Contracts\HttpClient\HttpClientInterface;

final class WhatsAppSenderFactory
{
    public function __construct(
        private readonly HttpClientInterface $http,
        private readonly Log $log,
    ) {
    }

    public function create(string $url, string $token): WhatsAppSenderInterface
    {
        return '' === $url ? new FakeWhatsAppSender($this->log) : new HttpWhatsAppSender($this->http, $this->log, $url, $token);
    }
}
