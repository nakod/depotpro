import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { api } from '@/api/http';
import { messageErreur } from '@/api/errors';
import type { Site } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { AsyncButton } from '@/components/AsyncButton';
import { useToast } from '@/components/Toast';
import { Head, Tabs } from '@/components/ui';
import { useOnline } from '@/offline/useOnline';

/**
 * Paramètres du site (maquette parametres.html, lot 11) : onglets Site,
 * Paiements, Crédit et consigne, Alertes ; un seul « Enregistrer ». Nom vide :
 * retour sur l'onglet Site avec le message. Le catalogue et les prix se
 * règlent dans Produits (lot 6).
 */
export type Onglet = 'site' | 'paiements' | 'credit' | 'alertes';

export const ALERTES: [string, string][] = [
  ['low_stock', 'Stock sous le seuil'],
  ['count_discrepancy', 'Écart d’inventaire validé'],
  ['cash_discrepancy', 'Écart de caisse à la clôture'],
  ['sale_cancellation', 'Vente annulée'],
  ['credit_limit_exceeded', 'Plafond de crédit dépassé'],
  ['negative_stock', 'Stock négatif (ventes hors ligne)'],
  ['receipt_discrepancy', 'Écart de réception (compté ≠ facturé)'],
  ['off_hours', 'Activité hors horaires'],
  ['unmatched_payment', 'Paiement mobile non rapproché'],
  ['rejected_operation', 'Opération hors ligne refusée'],
];

const MODES: [string, string][] = [['mtn_momo', 'MTN MoMo'], ['moov_money', 'Moov Money'], ['credit', 'Vente à crédit (clients enregistrés)']];

/** Contrôle avant l'envoi : renvoie l'onglet et le message à afficher, ou null. */
export function verifierParametres(d: Pick<Site, 'name' | 'settings'>): [Onglet, string] | null {
  if (!d.name.trim()) return ['site', 'Le nom du site est obligatoire.'];
  const { openingTime: o, closingTime: f } = d.settings;
  if ((o && !f) || (!o && f)) return ['site', 'Indiquez l’heure d’ouverture et l’heure de fermeture.'];
  return null;
}

export function basculer(liste: string[], k: string, oui: boolean): string[] {
  return oui ? Array.from(new Set([...liste, k])) : liste.filter((x) => x !== k);
}

export function Parametres() {
  const { me, lectureSeule } = useAuth();
  const toast = useToast();
  const online = useOnline();
  const qc = useQueryClient();
  const [onglet, setOnglet] = useState<Onglet>('site');
  const siteQ = useQuery({ queryKey: ['site', me?.activeSite?.id], queryFn: () => api<Site>(`/api/sites/${me!.activeSite!.id}`), enabled: !!me?.activeSite });
  const [d, setD] = useState<Site | null>(null);
  useEffect(() => setD(siteQ.data ?? null), [siteQ.data]);
  const reg = (patch: Partial<Site['settings']>) => d && setD({ ...d, settings: { ...d.settings, ...patch } });
  const nombre = (v: string) => parseInt(v.replace(/\D/g, ''), 10) || 0;

  const enregistrer = async () => {
    if (!d) return;
    const err = verifierParametres(d);
    if (err) {
      setOnglet(err[0]);
      toast(err[1]);
      return;
    }
    try {
      await api(d['@id'], {
        method: 'PATCH',
        body: { name: d.name.trim(), city: d.city, phone: d.phone, crateDeposit: d.crateDeposit, returnDelayDays: d.returnDelayDays, alertPreferences: d.alertPreferences, settings: d.settings },
      });
      toast('Paramètres enregistrés.');
      await qc.invalidateQueries({ queryKey: ['site'] });
      await qc.invalidateQueries({ queryKey: ['me'] });
    } catch (e) {
      toast(messageErreur(e));
    }
  };

  const dest = (i: number, v: string) => {
    if (!d) return;
    const r = [...d.alertPreferences.recipients];
    while (r.length <= i) r.push('');
    r[i] = v.replace(/\s/g, '');
    setD({ ...d, alertPreferences: { ...d.alertPreferences, recipients: r } });
  };

  return (
    <>
      <Head titre="Paramètres" sousTitre={me?.activeSite?.name ?? ''} actions={<AsyncButton type="button" className="btn pri big" disabled={!online || lectureSeule || !d} onClick={enregistrer}>Enregistrer</AsyncButton>} />
      {!online ? <div className="banner info">Les paramètres se modifient en ligne seulement.</div> : null}
      <Tabs value={onglet} onChange={setOnglet} items={[['site', 'Site'], ['paiements', 'Paiements'], ['credit', 'Crédit et consigne'], ['alertes', 'Alertes']]} />
      {!d ? null : onglet === 'site' ? (
        <div className="split">
          <section className="card"><h2>Le site</h2><p className="sub">Imprimé sur les tickets et les bons.</p>
            <div className="grid2">
              <div className="field"><label htmlFor="p-nom">Nom du site *</label><input className="input" id="p-nom" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} /></div>
              <div className="field"><label htmlFor="p-ville">Ville, quartier</label><input className="input" id="p-ville" value={d.city ?? ''} onChange={(e) => setD({ ...d, city: e.target.value })} /></div>
              <div className="field"><label htmlFor="p-tel">Téléphone</label><input className="input" id="p-tel" inputMode="tel" value={d.phone ?? ''} onChange={(e) => setD({ ...d, phone: e.target.value })} /></div>
              <div className="field"><label htmlFor="p-ifu">N° IFU</label><input className="input" id="p-ifu" inputMode="numeric" value={d.settings.ifu ?? ''} onChange={(e) => reg({ ifu: e.target.value })} /></div>
            </div>
          </section>
          <section className="card"><h2>Horaires</h2><p className="sub">Une vente en dehors de ces heures déclenche une alerte.</p>
            <div className="grid2">
              <div className="field"><label htmlFor="p-ouv">Ouverture</label><input className="input" id="p-ouv" type="time" value={d.settings.openingTime ?? ''} onChange={(e) => reg({ openingTime: e.target.value || null })} /></div>
              <div className="field"><label htmlFor="p-fer">Fermeture</label><input className="input" id="p-fer" type="time" value={d.settings.closingTime ?? ''} onChange={(e) => reg({ closingTime: e.target.value || null })} /></div>
            </div>
          </section>
        </div>
      ) : onglet === 'paiements' ? (
        <div className="split">
          <section className="card"><h2>Modes acceptés</h2><p className="sub">Ceux qui apparaissent au paiement d’une vente.</p>
            <label className="chk"><input type="checkbox" checked disabled /><span>Espèces</span></label>
            {MODES.map(([k, l]) => (
              <label className="chk" key={k}><input type="checkbox" checked={d.settings.paymentMethods.includes(k)} onChange={(e) => reg({ paymentMethods: basculer(d.settings.paymentMethods, k, e.target.checked) })} /><span>{l}</span></label>
            ))}
          </section>
          <section className="card"><h2>Caisse</h2><p className="sub">Proposé au caissier à l’ouverture de sa caisse.</p>
            <div className="field"><label htmlFor="p-fond">Fond de caisse habituel (FCFA)</label><input className="input" id="p-fond" inputMode="numeric" value={String(d.settings.defaultFloat)} onChange={(e) => reg({ defaultFloat: nombre(e.target.value) })} /></div>
          </section>
        </div>
      ) : onglet === 'credit' ? (
        <div className="split">
          <section className="card"><h2>Vente à crédit</h2><p className="sub">Le plafond de chaque client se règle dans sa fiche.</p>
            <label className="chk"><input type="checkbox" checked={d.settings.blockOverLimit} onChange={(e) => reg({ blockOverLimit: e.target.checked })} /><span>Bloquer la vente au-delà du plafond (le gérant peut l’accepter avec un motif)</span></label>
            <div className="field"><label htmlFor="p-delai">Relancer un client après (jours)</label><input className="input" id="p-delai" inputMode="numeric" value={String(d.returnDelayDays)} onChange={(e) => setD({ ...d, returnDelayDays: Math.max(1, nombre(e.target.value)) })} /></div>
          </section>
          <section className="card"><h2>Consigne des casiers</h2><p className="sub">Facturée quand un client ne rend pas ses casiers vides.</p>
            <div className="field"><label htmlFor="p-cons">Consigne d’un casier (FCFA)</label><input className="input" id="p-cons" inputMode="numeric" value={String(d.crateDeposit)} onChange={(e) => setD({ ...d, crateDeposit: nombre(e.target.value) })} /></div>
          </section>
        </div>
      ) : (
        <div className="split">
          <section className="card"><h2>Alertes WhatsApp</h2><p className="sub">Envoyées au propriétaire et au gérant.</p>
            {ALERTES.map(([k, l]) => (
              <label className="chk" key={k}><input type="checkbox" checked={d.alertPreferences.types.includes(k)} onChange={(e) => setD({ ...d, alertPreferences: { ...d.alertPreferences, types: basculer(d.alertPreferences.types, k, e.target.checked) } })} /><span>{l}</span></label>
            ))}
          </section>
          <section className="card"><h2>Destinataires</h2><p className="sub">Numéros WhatsApp.</p>
            <div className="field"><label htmlFor="p-wa1">Propriétaire</label><input className="input" id="p-wa1" inputMode="tel" value={d.alertPreferences.recipients[0] ?? ''} onChange={(e) => dest(0, e.target.value)} /></div>
            <div className="field"><label htmlFor="p-wa2">Gérant</label><input className="input" id="p-wa2" inputMode="tel" value={d.alertPreferences.recipients[1] ?? ''} onChange={(e) => dest(1, e.target.value)} /></div>
            <div className="field"><label htmlFor="p-h">Heure du résumé de la journée</label><input className="input" id="p-h" type="time" value={d.alertPreferences.reportTime} onChange={(e) => setD({ ...d, alertPreferences: { ...d.alertPreferences, reportTime: e.target.value } })} /></div>
          </section>
        </div>
      )}
    </>
  );
}
