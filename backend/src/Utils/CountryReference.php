<?php

namespace App\Utils;

use App\Entity\Country;
use Doctrine\ORM\EntityManagerInterface;

/**
 * Pays proposés à l'installation (migration Version20261202160000, données
 * de démonstration, tests). Le Super-admin en ajoute d'autres depuis l'écran
 * « Pays ». Longueurs = nombre de chiffres du numéro national, sans l'indicatif.
 */
final class CountryReference
{
    /** @var list<array{0:string,1:string,2:string,3:int[],4:string,5:string,6:int}> iso, nom, indicatif, longueurs, exemple, devise, ordre */
    public const LISTE = [
        ['BJ', 'Bénin', '229', [8, 10], '01 97 00 00 00', 'XOF', 1],
        ['TG', 'Togo', '228', [8], '90 00 00 00', 'XOF', 2],
        ['CI', "Côte d'Ivoire", '225', [10], '07 00 00 00 00', 'XOF', 3],
        ['BF', 'Burkina Faso', '226', [8], '70 00 00 00', 'XOF', 4],
        ['NE', 'Niger', '227', [8], '90 00 00 00', 'XOF', 5],
        ['ML', 'Mali', '223', [8], '70 00 00 00', 'XOF', 6],
        ['SN', 'Sénégal', '221', [9], '77 000 00 00', 'XOF', 7],
        ['GN', 'Guinée', '224', [9], '620 00 00 00', 'GNF', 8],
        ['NG', 'Nigeria', '234', [10], '803 000 0000', 'NGN', 9],
        ['GH', 'Ghana', '233', [9], '24 000 0000', 'GHS', 10],
        ['CM', 'Cameroun', '237', [9], '6 70 00 00 00', 'XAF', 11],
        ['FR', 'France', '33', [9], '6 12 34 56 78', 'EUR', 20],
    ];

    /** @return array<string, Pays> par code ISO */
    public static function create(EntityManagerInterface $em): array
    {
        $country = [];
        foreach (self::LISTE as [$iso, $name, $dialCode, $lengths, $example, $currency, $sortOrder]) {
            $p = (new Country())->setIso($iso)->setName($name)->setDialCode($dialCode)->setLengths($lengths)
                ->setExample($example)->setCurrency($currency)->setSortOrder($sortOrder);
            $em->persist($p);
            $country[$iso] = $p;
        }

        return $country;
    }
}
