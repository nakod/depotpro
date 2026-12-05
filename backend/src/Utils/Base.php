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

    /** Texte comparé sans casse, sans accents et sans espaces superflus. */
    public static function normaliserTexte(?string $texte): string
    {
        $texte = trim((string) $texte);
        $texte = strtr($texte, ['À' => 'A', 'Á' => 'A', 'Â' => 'A', 'Ã' => 'A', 'Ä' => 'A', 'Å' => 'A', 'Æ' => 'AE', 'Ç' => 'C', 'È' => 'E', 'É' => 'E', 'Ê' => 'E', 'Ë' => 'E', 'Ì' => 'I', 'Í' => 'I', 'Î' => 'I', 'Ï' => 'I', 'Ñ' => 'N', 'Ò' => 'O', 'Ó' => 'O', 'Ô' => 'O', 'Õ' => 'O', 'Ö' => 'O', 'Ø' => 'O', 'Œ' => 'OE', 'Ù' => 'U', 'Ú' => 'U', 'Û' => 'U', 'Ü' => 'U', 'Ý' => 'Y', 'ß' => 'SS']);
        $texte = mb_strtolower($texte);
        $texte = strtr($texte, ['à' => 'a', 'á' => 'a', 'â' => 'a', 'ã' => 'a', 'ä' => 'a', 'å' => 'a', 'æ' => 'ae', 'ç' => 'c', 'è' => 'e', 'é' => 'e', 'ê' => 'e', 'ë' => 'e', 'ì' => 'i', 'í' => 'i', 'î' => 'i', 'ï' => 'i', 'ñ' => 'n', 'ò' => 'o', 'ó' => 'o', 'ô' => 'o', 'õ' => 'o', 'ö' => 'o', 'ø' => 'o', 'œ' => 'oe', 'ù' => 'u', 'ú' => 'u', 'û' => 'u', 'ü' => 'u', 'ý' => 'y', 'ÿ' => 'y']);

        return trim(preg_replace('/\s+/', ' ', $texte) ?? '');
    }

    /** Slug ASCII d'un libellé : minuscules, sans accents, pluriel simple retiré. */
    public static function slug(string $texte): string
    {
        $slug = preg_replace('/[^a-z0-9]+/', '-', self::normaliserTexte($texte)) ?? '';
        $slug = trim($slug, '-');
        if (\strlen($slug) > 4 && str_ends_with($slug, 's') && !str_ends_with($slug, 'ss')) {
            $slug = substr($slug, 0, -1);
        }

        return $slug;
    }
}
