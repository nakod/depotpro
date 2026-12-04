import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/api/http';
import { ApiError, messageErreur } from '@/api/errors';
import { usePays } from '@/api/pays';
import { useToast } from '@/components/Toast';
import { Badge, Champ, Head, Modal } from '@/components/ui';
import { drapeau, type Country } from '@/lib/telephone';
import { AsyncButton } from '@/components/AsyncButton';

/**
 * Pays pris en charge (Super-admin) : indicatif et longueurs du numéro
 * national. Un pays inactif disparaît des listes de l'application ; les
 * comptes qui en ont déjà un numéro restent valides.
 */
export function PaysAdmin() {
  const toast = useToast();
  const qc = useQueryClient();
  const liste = usePays(true);
  const [edition, setEdition] = useState<Country | 'nouveau' | null>(null);

  const rafraichir = () => qc.invalidateQueries({ queryKey: ['country'] });
  const basculer = async (p: Country) => {
    try {
      await api(p['@id']!, { method: 'PATCH', body: { active: !p.active } });
      await rafraichir();
    } catch (e) {
      toast(messageErreur(e));
    }
  };

  return (
    <>
      <Head titre="Pays et indicatifs" sousTitre="Pays proposés dans les champs téléphone et à la connexion."
        actions={<button type="button" className="btn pri" onClick={() => setEdition('nouveau')}>Ajouter un pays</button>} />
      <section className="card"><div className="tbl-wrap">
        <table>
          <thead><tr><th>Pays</th><th>Indicatif</th><th>Chiffres</th><th>Exemple</th><th>Devise</th><th>Ordre</th><th>État</th><th /></tr></thead>
          <tbody>
            {liste.map((p) => (
              <tr key={p.iso}>
                <td>{drapeau(p.iso)} {p.name} <span className="muted">({p.iso})</span></td>
                <td>+{p.dialCode}</td>
                <td>{p.lengths.join(' ou ')}</td>
                <td className="muted">{p.example}</td>
                <td>{p.currency}</td>
                <td>{p.sortOrder}</td>
                <td>{p.active ? <Badge tone="t-green">Actif</Badge> : <Badge tone="t-amber">Inactif</Badge>}</td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  <button type="button" className="btn sm" onClick={() => setEdition(p)}>Modifier</button>{' '}
                  <AsyncButton type="button" className="btn sm" onClick={() => basculer(p)}>{p.active ? 'Désactiver' : 'Activer'}</AsyncButton>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div></section>
      {edition ? <EditionPays country={edition === 'nouveau' ? null : edition} onClose={() => setEdition(null)} onDone={async () => { setEdition(null); await rafraichir(); }} /> : null}
    </>
  );
}

function EditionPays({ country, onClose, onDone }: { country: Country | null; onClose: () => void; onDone: () => Promise<void> }) {
  const [f, setF] = useState({
    iso: country?.iso ?? '', name: country?.name ?? '', dialCode: country?.dialCode ?? '',
    lengths: country?.lengths.join(', ') ?? '', example: country?.example ?? '', currency: country?.currency ?? 'XOF', sortOrder: String(country?.sortOrder ?? 100),
  });
  const [erreur, setErreur] = useState<string | null>(null);

  const ok = async () => {
    setErreur(null);
    const lengths = f.lengths.split(/[,;\s]+/).filter(Boolean).map(Number);
    if (lengths.some((n) => !Number.isInteger(n))) return setErreur('Chiffres : des nombres séparés par des virgules (ex. 8, 10).');
    const body = { ...f, lengths, example: f.example || null, sortOrder: Number(f.sortOrder) || 100 };
    try {
      await api(country ? country['@id']! : '/api/countries', { method: country ? 'PATCH' : 'POST', body });
      await onDone();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : 'Erreur.');
    }
  };

  return (
    <Modal titre={country ? `Modifier ${country.name}` : 'Nouveau pays'} onClose={onClose}
      footer={<AsyncButton type="button" className="btn pri" disabled={!f.iso || !f.name || !f.dialCode || !f.lengths} onClick={() => ok()}>Enregistrer</AsyncButton>}>
      <div className="form">
        <div className="g2">
          <Champ label="Code ISO (2 lettres)"><input className="input" maxLength={2} value={f.iso} onChange={(e) => setF({ ...f, iso: e.target.value.toUpperCase() })} placeholder="GA" /></Champ>
          <Champ label="Nom"><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Gabon" /></Champ>
          <Champ label="Indicatif (sans +)"><input className="input" inputMode="numeric" value={f.dialCode} onChange={(e) => setF({ ...f, dialCode: e.target.value.replace(/\D/g, '') })} placeholder="241" /></Champ>
          <Champ label="Chiffres du numéro national"><input className="input" value={f.lengths} onChange={(e) => setF({ ...f, lengths: e.target.value })} placeholder="8 ou 8, 10" /></Champ>
          <Champ label="Exemple affiché"><input className="input" value={f.example} onChange={(e) => setF({ ...f, example: e.target.value })} placeholder="06 00 00 00" /></Champ>
          <Champ label="Devise"><input className="input" maxLength={3} value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value.toUpperCase() })} /></Champ>
          <Champ label="Ordre dans les listes"><input className="input" inputMode="numeric" value={f.sortOrder} onChange={(e) => setF({ ...f, sortOrder: e.target.value })} /></Champ>
        </div>
        {erreur ? <div className="err" role="alert">{erreur}</div> : null}
      </div>
    </Modal>
  );
}
