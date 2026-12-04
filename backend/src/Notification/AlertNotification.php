<?php

namespace App\Notification;

/**
 * Message Messenger : envoyer une alerte par WhatsApp. Il porte l'identifiant
 * du dépôt (jamais lu en session : le traitement est asynchrone).
 */
final class AlertNotification
{
    public function __construct(
        public readonly string $alerteId,
        public readonly string $depotId,
    ) {
    }
}
