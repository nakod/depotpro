<?php

namespace App\Notification;

/**
 * Message Messenger : rapport journalier d'un dépôt (CA, caisse, emballages, écarts).
 */
final class DailyReportNotification
{
    public function __construct(
        public readonly string $depotId,
        public readonly string $date,
    ) {
    }
}
