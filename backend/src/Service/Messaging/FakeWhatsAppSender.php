<?php

namespace App\Service\Messaging;

use App\Logger\Log;

/**
 * Envoi simulé : les messages sont journalisés et gardés en mémoire (tests).
 */
class FakeWhatsAppSender implements WhatsAppSenderInterface
{
    /** @var array<int, array{numero:string, message:string}> */
    private array $envoyes = [];

    public function __construct(private readonly Log $log)
    {
    }

    public function envoyer(string $number, string $message): void
    {
        $this->envoyes[] = ['number' => $number, 'message' => $message];
        $this->log->whatsapp('[simulé] '.$number.' : '.$message);
    }

    /** @return array<int, array{numero:string, message:string}> */
    public function getEnvoyes(): array
    {
        return $this->envoyes;
    }

    public function vider(): void
    {
        $this->envoyes = [];
    }
}
