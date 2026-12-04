/**
 * Étapes de l'en-tête des écrans de saisie : « Produits → Paiement → Terminé ».
 * `etape` est numérotée à partir de 1. Masquées sur téléphone (CSS).
 */
export function Steps({ etapes, etape }: { etapes: string[]; etape: number }) {
  return (
    <ol className="steps" aria-label="Étapes">
      {etapes.map((libelle, i) => {
        const rang = i + 1;
        const classe = rang === etape ? 'on' : rang < etape ? 'ok' : '';
        return (
          <li key={libelle} className={classe} aria-current={rang === etape ? 'step' : undefined}>
            <b>{rang < etape ? '✓' : rang}</b>
            <span>{libelle}</span>
          </li>
        );
      })}
    </ol>
  );
}
