<?php

namespace App\Service\Payment;

use Symfony\Contracts\HttpClient\HttpClientInterface;

final class MobileMoneyGatewayFactory
{
    public function __construct(private readonly HttpClientInterface $http)
    {
    }

    public function create(string $url, string $key): MobileMoneyGatewayInterface
    {
        return '' === $url ? new FakeMobileMoneyGateway() : new PayConnectGateway($this->http, $url, $key);
    }
}
