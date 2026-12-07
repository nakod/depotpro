import { useMemo, useState } from 'react';
import { Icon } from '@/theme/icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { api, ouvrirPdf } from '@/api/http';
import { messageErreur } from '@/api/errors';
import type { CashSession, Hydra, Sale } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { AsyncButton } from '@/components/AsyncButton';
import { Drawer } from '@/components/Drawer';
import { ListPage } from '@/components/ListPage';
import { StatCards } from '@/components/StatCards';
import { useToast } from '@/components/Toast';
import { AmountInput } from '@/components/AmountInput';
import { fcfa, MODES_PAIEMENT, time } from '@/lib/format';

const STATUTS: Record<string, [string, string]> = { payee: ['Payée', 't-green'], credit: ['À crédit', 't-amber'], annulee: ['Annulée', 't-grey'] };

export function etatVente(s: Sale): 'payee' | 'credit' | 'annulee' {
  if (s.status === 'cancelled') return 'annulee';
  return (s.paymentMethod ?? '').split('+').includes('credit') ? 'credit' : 'payee';
}

export function debutPeriode(periode: string): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  if (periode === 'hier') d.setDate(d.getDate() - 1);
  if (periode === 'semaine') d.setDate(d.getDate() - 6);
  if (periode === 'mois') d.setDate(1);
  return d;
}

export type FiltreVente = 'toutes' | 'payee' | 'credit' | 'annulee';

export function compteVentes(ventes: Sale[], cle: FiltreVente) {
  const liste = ventes.filter((v) => (cle === 'toutes' ? etatVente(v) !== 'annulee' : etatVente(v) === cle));
  return { n: liste.length, total: liste.reduce((a, v) => a + v.total, 0) };
}

export function filtrerVentes(ventes: Sale[], { filtre, q, depuis, vendeur }: { filtre: FiltreVente; q: string; depuis: number; vendeur: string }) {
  return ventes.filter((v) => {
    const okEtat = filtre === 'toutes' || etatVente(v) === filtre;
    const okQ = !q || `${v.number} ${v.customerName}`.toLowerCase().includes(q.toLowerCase());
    const okPeriode = new Date(v.occurredAt).getTime() >= depuis;
    const okVendeur = !vendeur || v.sellerName === vendeur;
    return okEtat && okQ && okPeriode && okVendeur;
  });
}

export function Ventes({ nouveau }: { nouveau: string }) {
  const { hasRole } = useAuth();
  const gerant = hasRole('ROLE_MANAGER');
  const toast = useToast();
  const qc = useQueryClient();
  const [filtre, setFiltre] = useState<FiltreVente>('toutes');
  const [q, setQ] = useState('');
  const [periode, setPeriode] = useState('aujourdhui');
  const [vendeur, setVendeur] = useState('');
  const [detail, setDetail] = useState<Sale | null>(null);
  const [ouverture, setOuverture] = useState(false);
  const [fond, setFond] = useState('');
  const [motif, setMotif] = useState('');
  const [annulation, setAnnulation] = useState(false);

  const { data, isPending, error } = useQuery({ queryKey: ['ventes'], queryFn: () => api<Hydra<Sale>>('/api/sales', { query: { itemsPerPage: 100 } }) });
  const { data: caisse } = useQuery({ queryKey: ['caisse-courante'], queryFn: () => api<CashSession>('/api/cash_sessions/current'), retry: false, enabled: !gerant });
  const ventes = data?.member ?? [];
  const vendeurs = [...new Set(ventes.map((v) => v.sellerName).filter(Boolean))] as string[];
  const depuis = debutPeriode(periode).getTime();
  const filtrees = useMemo(
    () => filtrerVentes(ventes, { filtre, q, depuis, vendeur }),
    [ventes, filtre, q, vendeur, depuis],
  );

  const compte = (cle: FiltreVente) => compteVentes(ventes, cle);
  const totaux = filtrees.filter((v) => etatVente(v) !== 'annulee');

  const ouvrirCaisse = async () => {
    try {
      await api('/api/cash_sessions', { method: 'POST', body: { openingFloat: parseInt(fond || '0', 10) || 0 } });
      toast('Caisse ouverte. Vous pouvez vendre.');
      setOuverture(false);
      await qc.invalidateQueries({ queryKey: ['caisse-courante'] });
    } catch (e) {
      toast(messageErreur(e));
    }
  };

  const annuler = async (sale: Sale) => {
    try {
      await api(`/api/sales/${sale.id}/cancel`, { method: 'POST', body: { reason: motif } });
      toast(`Vente ${sale.number} annulée : stock et compte client rétablis.`);
      setDetail(null);
      setAnnulation(false);
      setMotif('');
      await qc.invalidateQueries({ queryKey: ['ventes'] });
    } catch (e) {
      toast(messageErreur(e));
    }
  };

  return (
    <>
      <ListPage<Sale>
        titre="Ventes"
        sousTitre={gerant ? "Toutes les ventes du site · aujourd'hui" : "Mes ventes d'aujourd'hui"}
        action={<Link className="btn pri big" to={nouveau}><Icon name="plus" />Nouvelle vente</Link>}
        stats={<>
          {gerant ? (
            <div className="banner info"><Icon name="info" /><span>Vous vendez <b>sans caisse</b> (gérant). L’argent encaissé sera suivi dans le rapport du jour, ligne « Encaissé hors caisse ».</span></div>
          ) : caisse ? (
            <div className="banner ok"><Icon name="wallet" /><span><b>Caisse ouverte</b> · fond de caisse {fcfa(caisse.openingFloat)}</span></div>
          ) : (
            <div className="banner warn"><Icon name="wallet" /><span><b>Votre caisse n’est pas ouverte.</b> Ouvrez-la avant de vendre.</span><button type="button" className="btn pri sm" onClick={() => setOuverture(true)}>Ouvrir ma caisse</button></div>
          )}
          <StatCards actif={filtre} onChange={(k) => setFiltre(k as typeof filtre)} items={[
          { key: 'toutes', label: 'Toutes', count: compte('toutes').n, value: fcfa(compte('toutes').total) },
          { key: 'payee', label: 'Payées', count: compte('payee').n, value: fcfa(compte('payee').total) },
          { key: 'credit', label: 'À crédit', count: compte('credit').n, value: fcfa(compte('credit').total) },
          { key: 'annulee', label: 'Annulées', count: compte('annulee').n, value: fcfa(compte('annulee').total) },
        ]} />
        </>}
        toolbar={
          <>
            <div className="search"><input className="input" aria-label="Rechercher" placeholder="N° de ticket ou client" value={q} onChange={(e) => setQ(e.target.value)} /></div>
            <select className="input" aria-label="Période" value={periode} onChange={(e) => setPeriode(e.target.value)}>
              <option value="aujourdhui">Aujourd’hui</option>
              <option value="hier">Hier</option>
              <option value="semaine">7 derniers jours</option>
              <option value="mois">Ce mois</option>
            </select>
            {gerant && vendeurs.length > 0 ? (
              <select className="input" aria-label="Vendeur" value={vendeur} onChange={(e) => setVendeur(e.target.value)}>
                <option value="">Tous les vendeurs</option>
                {vendeurs.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            ) : null}
          </>
        }
        colonnes={[
          { titre: 'Ticket', rendu: (v) => <><span className="main-t">{v.number}</span><span className="sub-t">{time(v.occurredAt)}</span></> },
          { titre: 'Client', rendu: (v) => v.customerName },
          { titre: 'Casiers', num: true, rendu: (v) => v.depositedCrates },
          { titre: 'Paiement', rendu: (v) => (v.paymentMethod ?? '').split('+').map((m) => MODES_PAIEMENT[m] ?? m).join(' + ') },
          ...(gerant ? [{ titre: 'Vendu par', rendu: (v: Sale) => v.sellerName ?? '—' }] : []),
          { titre: 'Statut', rendu: (v) => <span className={`badge ${STATUTS[etatVente(v)]![1]}`}>{STATUTS[etatVente(v)]![0]}</span> },
          { titre: 'Montant', num: true, rendu: (v) => <b style={etatVente(v) === 'annulee' ? { textDecoration: 'line-through', color: 'var(--muted)' } : undefined}>{fcfa(v.total)}</b> },
        ]}
        lignes={filtrees}
        onLigne={setDetail}
        chargement={isPending}
        erreur={error}
        vide="Aucune vente ne correspond."
        pied={<tr><td colSpan={gerant ? 6 : 5}>{totaux.length} vente(s) · {totaux.reduce((a, v) => a + v.depositedCrates, 0)} casiers</td><td className="num">{fcfa(totaux.reduce((a, v) => a + v.total, 0))}</td></tr>}
      />

      <Drawer titre="Ouvrir ma caisse" open={ouverture} onClose={() => setOuverture(false)} footer={<><button className="btn" type="button" onClick={() => setOuverture(false)}>Annuler</button><AsyncButton className="btn pri" type="button" onClick={ouvrirCaisse}>Ouvrir la caisse</AsyncButton></>}>
        <p className="muted">Comptez la monnaie présente au début du service. 0 est accepté.</p>
        <div className="field"><label htmlFor="fond">Fond de caisse (FCFA)</label><AmountInput id="fond" label="Fond de caisse" value={fond} onChange={setFond} /></div>
      </Drawer>

      <Drawer titre={detail ? `Vente ${detail.number}` : 'Vente'} open={!!detail} onClose={() => { setDetail(null); setAnnulation(false); setMotif(''); }}
        footer={detail ? <>
          {detail.id ? <AsyncButton type="button" className="btn" onClick={() => ouvrirPdf(`/api/sales/${detail.id}/ticket.pdf`)}>Ticket PDF</AsyncButton> : null}
          <button type="button" className="btn" onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`Vente ${detail.number} — ${fcfa(detail.total)} — ${detail.customerName}`)}`, '_blank', 'noopener')}>WhatsApp</button>
          {gerant && etatVente(detail) !== 'annulee' ? <AsyncButton type="button" className="btn danger" onClick={() => (annulation ? annuler(detail) : setAnnulation(true))}>{annulation ? 'Confirmer l’annulation' : 'Annuler la vente'}</AsyncButton> : null}
        </> : undefined}>
        {detail ? (
          <>
            <div className="rows">
              <div className="row"><span>Heure</span><b>{time(detail.occurredAt)}</b></div>
              <div className="row"><span>Client</span><b>{detail.customerName}</b></div>
              <div className="row"><span>Vendu par</span><b>{detail.sellerName ?? '—'}</b></div>
              <div className="row"><span>Paiement</span><b>{(detail.paymentMethod ?? '').split('+').map((m) => MODES_PAIEMENT[m] ?? m).join(' + ')}</b></div>
              <div className="row"><span>Statut</span><b>{STATUTS[etatVente(detail)]![0]}</b></div>
            </div>
            <div className="box">
              <div className="box-t"><b>Produits</b></div>
              {detail.lines.map((l, i) => <div className="row" key={`${l.siteProduct}-${i}`}><span>{l.quantity} × {l.productName}</span><b>{fcfa(l.amount)}</b></div>)}
              <div className="row total"><span>Total</span><b>{fcfa(detail.total)}</b></div>
            </div>
            {annulation ? <div className="field"><label htmlFor="motif">Motif de l’annulation (5 caractères minimum)</label><textarea id="motif" className="input" value={motif} onChange={(e) => setMotif(e.target.value)} /></div> : null}
          </>
        ) : null}
      </Drawer>
    </>
  );
}
