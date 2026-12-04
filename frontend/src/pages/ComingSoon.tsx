import { Head } from '@/components/ui';

/** Entrée d'un lot non livré (modèle auto-moto ComingSoonPage). */
export function ComingSoon({ titre = 'Bientôt disponible' }: { titre?: string }) {
  return (
    <>
      <Head titre={titre} />
      <div className="empty">Ce module sera disponible dans une prochaine version.</div>
    </>
  );
}
