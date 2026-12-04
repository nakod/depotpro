<?php

declare(strict_types=1);

namespace App\Service\Schedule;

/**
 * Une expression cron à cinq champs, évaluée sans dépendance.
 *
 * L'hébergement mutualisé ne laisse qu'une poignée de tâches planifiées : une
 * seule ligne de crontab appelle {@see \App\Command\CronCommand},
 * et c'est ici que se décide, à chaque passage, ce qui est dû. Les cadences
 * deviennent donc des données en base, plus des lignes de crontab.
 *
 * Le composant symfony/scheduler ferait ce travail, mais sa syntaxe cron repose
 * sur dragonmantank/cron-expression — absent, et une dépendance de plus à
 * installer sur un hébergement où l'on n'a pas toujours composer.
 *
 * Formats acceptés par champ : etoile, 5, 1,15, 9-17, etoile/5, 9-17/2.
 */
final class CronExpression
{
    /** Bornes de chaque champ, dans l'ordre où cron les écrit. */
    private const RANGES = [
        'minute' => [0, 59],
        'heure' => [0, 23],
        'jour du mois' => [1, 31],
        'mois' => [1, 12],
        'jour de la semaine' => [0, 6],
    ];

    /** Raccourcis usuels, pour que la base reste lisible. */
    private const ALIASES = [
        '@hourly' => '0 * * * *',
        '@daily' => '0 0 * * *',
        '@midnight' => '0 0 * * *',
        '@weekly' => '0 0 * * 0',
        '@monthly' => '0 0 1 * *',
        '@yearly' => '0 0 1 1 *',
        '@annually' => '0 0 1 1 *',
    ];

    /** @var array<string, int[]> valeurs autorisées, par champ */
    private array $autorisees = [];

    /**
     * Vrai quand le champ vaut une étoile.
     *
     * Le jour du mois et le jour de la semaine se combinent en OU dès que les
     * deux sont restreints — règle de cron, et piège classique : « 0 0 1 * 1 »
     * passe le 1er du mois **et** tous les lundis, pas les 1ers qui tombent un
     * lundi. Savoir lequel des deux est ouvert est donc nécessaire.
     *
     * @var array<string, bool>
     */
    private array $ouverts = [];

    public function __construct(private readonly string $expression)
    {
        $normalisee = self::ALIASES[strtolower(trim($expression))] ?? trim($expression);
        $champs = preg_split('/\s+/', $normalisee) ?: [];

        if (5 !== count($champs)) {
            throw new \InvalidArgumentException(sprintf('Expression cron « %s » : cinq champs attendus, %d lu(s).', $expression, count($champs)));
        }

        foreach (array_keys(self::RANGES) as $index => $name) {
            $this->ouverts[$name] = '*' === $champs[$index];
            $this->autorisees[$name] = $this->parseChamp($name, $champs[$index]);
        }
    }

    /** Vrai si l'expression est valide, sans lever. */
    public static function estValide(string $expression): bool
    {
        try {
            new self($expression);

            return true;
        } catch (\InvalidArgumentException) {
            return false;
        }
    }

    /** Vrai si la minute donnée fait partie de celles que l'expression désigne. */
    public function correspond(\DateTimeInterface $instant): bool
    {
        $valeurs = [
            'minute' => (int) $instant->format('i'),
            'heure' => (int) $instant->format('G'),
            'jour du mois' => (int) $instant->format('j'),
            'mois' => (int) $instant->format('n'),
            'jour de la semaine' => (int) $instant->format('w'),
        ];

        foreach (['minute', 'heure', 'mois'] as $champ) {
            if (!in_array($valeurs[$champ], $this->autorisees[$champ], true)) {
                return false;
            }
        }

        return $this->jourRetenu(
            in_array($valeurs['jour du mois'], $this->autorisees['jour du mois'], true),
            in_array($valeurs['jour de la semaine'], $this->autorisees['jour de la semaine'], true)
        );
    }

    /**
     * Vrai si une minute due est passée depuis le dernier lancement.
     *
     * On ne compare pas à la minute courante : le répartiteur passe toutes les
     * cinq minutes, une tâche prévue à 6 h 03 ne tomberait jamais dessus. On
     * cherche donc une minute due dans l'intervalle laissé ouvert.
     *
     * Le rattrapage est borné : une base réveillée après un mois d'arrêt ne
     * doit pas rejouer trente relances, seulement reprendre le fil.
     */
    public function estDue(?\DateTimeInterface $dernierPassage, \DateTimeInterface $maintenant, int $rattrapageJours = 2): bool
    {
        $debut = \DateTime::createFromInterface($maintenant)->modify(sprintf('-%d days', $rattrapageJours));

        // Un dernier passage postérieur à maintenant vient d'une horloge qui
        // n'est pas celle-ci — la base et PHP peuvent être à deux heures d'écart.
        // S'y fier arrêterait la tâche pour de bon : aucune minute due ne se
        // trouve dans un intervalle vide. On repart alors de la fenêtre.
        if (null !== $dernierPassage && $dernierPassage > $debut && $dernierPassage <= $maintenant) {
            $debut = \DateTime::createFromInterface($dernierPassage);
        }

        // La minute du dernier passage est déjà consommée : on repart de la
        // suivante, sinon une tâche à la minute se relancerait sans fin.
        $curseur = (clone $debut)
            ->setTime((int) $debut->format('G'), (int) $debut->format('i'), 0)
            ->modify('+1 minute');

        while ($curseur <= $maintenant) {
            if ($this->correspond($curseur)) {
                return true;
            }
            $curseur->modify('+1 minute');
        }

        return false;
    }

    /**
     * Prochaine minute due après l'instant donné, ou null au-delà d'un an.
     *
     * Sert au seul affichage du suivi : une tâche dont le prochain passage est
     * introuvable est une expression écrite de travers — le 30 février.
     */
    public function prochainPassage(\DateTimeInterface $depuis): ?\DateTime
    {
        $jour = \DateTime::createFromInterface($depuis)->setTime(0, 0, 0);
        $minimum = \DateTime::createFromInterface($depuis)
            ->setTime((int) $depuis->format('G'), (int) $depuis->format('i'), 0)
            ->modify('+1 minute');

        // Les jours d'abord, les minutes seulement pour un jour retenu : un
        // balayage minute par minute sur un an ferait un demi-million de tours.
        for ($i = 0; $i <= 366; ++$i) {
            $candidat = (clone $jour)->modify(sprintf('+%d days', $i));
            if (!$this->jourCorrespond($candidat)) {
                continue;
            }

            foreach ($this->autorisees['heure'] as $heure) {
                foreach ($this->autorisees['minute'] as $minute) {
                    $instant = (clone $candidat)->setTime($heure, $minute, 0);
                    if ($instant >= $minimum) {
                        return $instant;
                    }
                }
            }
        }

        return null;
    }

    public function __toString(): string
    {
        return $this->expression;
    }

    private function jourCorrespond(\DateTimeInterface $jour): bool
    {
        if (!in_array((int) $jour->format('n'), $this->autorisees['mois'], true)) {
            return false;
        }

        return $this->jourRetenu(
            in_array((int) $jour->format('j'), $this->autorisees['jour du mois'], true),
            in_array((int) $jour->format('w'), $this->autorisees['jour de la semaine'], true)
        );
    }

    /** Les deux champs restreints : cron passe en OU. Sinon l'ouvert ne dit rien. */
    private function jourRetenu(bool $jourMois, bool $jourSemaine): bool
    {
        if (!$this->ouverts['jour du mois'] && !$this->ouverts['jour de la semaine']) {
            return $jourMois || $jourSemaine;
        }

        return $jourMois && $jourSemaine;
    }

    /** @return int[] */
    private function parseChamp(string $name, string $champ): array
    {
        [$min, $max] = self::RANGES[$name];
        $valeurs = [];

        foreach (explode(',', $champ) as $morceau) {
            $morceau = trim($morceau);
            if ('' === $morceau) {
                throw $this->invalide($name, $champ);
            }

            $pas = 1;
            if (str_contains($morceau, '/')) {
                [$morceau, $pasBrut] = explode('/', $morceau, 2);
                if (!ctype_digit($pasBrut) || 0 === (int) $pasBrut) {
                    throw $this->invalide($name, $champ);
                }
                $pas = (int) $pasBrut;
            }

            if ('*' === $morceau) {
                $debut = $min;
                $fin = $max;
            } elseif (str_contains($morceau, '-')) {
                [$debutBrut, $finBrut] = explode('-', $morceau, 2);
                $debut = $this->value($name, $debutBrut, $champ);
                $fin = $this->value($name, $finBrut, $champ);
                if ($debut > $fin) {
                    throw $this->invalide($name, $champ);
                }
            } else {
                $debut = $fin = $this->value($name, $morceau, $champ);
            }

            for ($v = $debut; $v <= $fin; $v += $pas) {
                $valeurs[] = $v;
            }
        }

        $valeurs = array_values(array_unique($valeurs));
        sort($valeurs);

        return $valeurs;
    }

    private function value(string $name, string $brut, string $champ): int
    {
        $brut = trim($brut);
        if (!ctype_digit($brut)) {
            throw $this->invalide($name, $champ);
        }

        $value = (int) $brut;
        // Cron admet 7 pour le dimanche, que format('w') écrit 0.
        if ('jour de la semaine' === $name && 7 === $value) {
            $value = 0;
        }

        [$min, $max] = self::RANGES[$name];
        if ($value < $min || $value > $max) {
            throw $this->invalide($name, $champ);
        }

        return $value;
    }

    private function invalide(string $name, string $champ): \InvalidArgumentException
    {
        [$min, $max] = self::RANGES[$name];

        return new \InvalidArgumentException(sprintf(
            'Expression cron « %s » : champ « %s » illisible (« %s »), attendu entre %d et %d.',
            $this->expression,
            $name,
            $champ,
            $min,
            $max
        ));
    }
}
