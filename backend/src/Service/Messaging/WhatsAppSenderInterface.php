<?php

namespace App\Service\Messaging;

/**
 * Envoi de messages WhatsApp derrière une interface (modèle mimmo
 * Service/Payment) : implémentation réelle si WHATSAPP_API_URL est
 * renseignée, sinon FakeWhatsAppSender (journal var/log/whatsapp.log).
 */
interface WhatsAppSenderInterface
{
    public function envoyer(string $number, string $message): void;
}
