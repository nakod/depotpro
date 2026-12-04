<?php

namespace App\Service;

/**
 * Montant en lettres pour les recus : 150000 -> "cent cinquante mille".
 * Regles francaises : "et" pour 21, 31... 71 ; "quatre-vingts" et "cents"
 * prennent un s quand rien ne suit ; "mille" est invariable.
 */
final class FrenchNumber
{
    private const UNITS = ['zero', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix',
        'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'];
    private const TENS = [2 => 'vingt', 3 => 'trente', 4 => 'quarante', 5 => 'cinquante', 6 => 'soixante'];

    public static function toWords(int $n): string
    {
        if ($n < 0) {
            return 'moins '.self::toWords(-$n);
        }
        if (0 === $n) {
            return 'zéro';
        }

        $parts = [];
        foreach ([1_000_000_000 => 'milliard', 1_000_000 => 'million'] as $value => $word) {
            if ($n >= $value) {
                $count = intdiv($n, $value);
                $parts[] = self::below1000($count, false).' '.$word.($count > 1 ? 's' : '');
                $n %= $value;
            }
        }
        if ($n >= 1000) {
            $count = intdiv($n, 1000);
            $parts[] = 1 === $count ? 'mille' : self::below1000($count, false).' mille';
            $n %= 1000;
        }
        if ($n > 0) {
            $parts[] = self::below1000($n, true);
        }

        return str_replace('zero', 'zéro', implode(' ', $parts));
    }

    /**
     * @param bool $final vrai si rien ne suit (accord de "cents" et "quatre-vingts")
     */
    private static function below1000(int $n, bool $final): string
    {
        $hundreds = intdiv($n, 100);
        $rest = $n % 100;
        $words = [];
        if ($hundreds > 0) {
            $words[] = (1 === $hundreds ? 'cent' : self::UNITS[$hundreds].' cent').($hundreds > 1 && 0 === $rest && $final ? 's' : '');
        }
        if ($rest > 0) {
            $words[] = self::below100($rest, $final);
        }

        return implode(' ', $words);
    }

    private static function below100(int $n, bool $final): string
    {
        if ($n < 20) {
            return self::UNITS[$n];
        }
        $ten = intdiv($n, 10);
        $unit = $n % 10;
        if (7 === $ten || 9 === $ten) {
            // 70-79 : soixante-dix... ; 90-99 : quatre-vingt-dix...
            $base = 7 === $ten ? 'soixante' : 'quatre-vingt';
            $sub = 10 + $unit;

            return $base.(71 === $n ? ' et ' : '-').self::UNITS[$sub];
        }
        if (8 === $ten) {
            return 0 === $unit ? 'quatre-vingt'.($final ? 's' : '') : 'quatre-vingt-'.self::UNITS[$unit];
        }

        return self::TENS[$ten].match ($unit) {
            0 => '',
            1 => ' et un',
            default => '-'.self::UNITS[$unit],
        };
    }
}
