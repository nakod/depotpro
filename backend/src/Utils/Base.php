<?php

namespace App\Utils;

/**
 * Fonctions utilitaires sans état (modèle mimmo Utils\Base).
 */
final class Base
{
    /**
     * Normalise un téléphone béninois : « 97 00 00 00 » ou « 01 97 00 00 00 »
     * → « +22997000000 » / « +2290197000000 » ; un numéro international est gardé.
     */
    public static function normaliserTelephone(string $phone): string
    {
        $t = preg_replace('/[\s.\-()]/', '', $phone) ?? '';
        if (str_starts_with($t, '00')) {
            $t = '+'.substr($t, 2);
        }
        if (str_starts_with($t, '+')) {
            return $t;
        }
        if (preg_match('/^\d{8,10}$/', $t)) {
            return '+229'.$t;
        }

        return $t;
    }

    public static function fcfa(int $amount): string
    {
        return number_format($amount, 0, ',', ' ').' FCFA';
    }

    public static function nb(int $n): string
    {
        return number_format($n, 0, ',', ' ');
    }
}
