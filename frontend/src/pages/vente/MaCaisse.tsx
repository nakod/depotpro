import { useQuery, useQueryClient } from '@tanstack/react-query';
import { EcranFin } from '@/components/EcranFin';
import { listerAttente, viderALaCloture } from '@/offline/paniers';
import { Icon } from '@/theme/icons';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api, ouvrirPdf } from '@/api/http';
import { ApiError, messageErreur } from '@/api/errors';
import type { CashSession, Hydra, RapportCaisse, Sale } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { AmountInput } from '@/components/AmountInput';
import { AsyncButton } from '@/components/AsyncButton';
import { useToast } from '@/components/Toast';
import { Head, Kpi } from '@/components/ui';
import { fcfa, time } from '@/lib/format';
import { uuidv7 } from '@/lib/uuid';
import { enqueue } from '@/offline/queue';
import { useOnline } from '@/offline/useOnline';

/**
 * Ma caisse du caissier (maquette caisse.html, lot 8, point 11) : ouverture
 * avec le fond saisi (0 accepté), attendus par mode, comptage des espèces,
 * explication obligatoire de tout écart (5 caractères min.), clôture, puis
 * résumé imprimable.
 */
export function etatComptage(compte: string, attendu: number): { libelle: string; ecart: number; juste: boolean } | null {
  if (compte === '') return null;
  const ecart = (parseInt(compte, 10) || 0) - attendu;
  return { ecart, juste: ecart === 0, libelle: ecart === 0 ? 'Compte juste' : ecart < 0 ? 'Il manque' : 'Il y a en trop' };
}

export function peutCloturer(compte: string, attendu: number, explication: string): boolean {
  const e = etatComptage(compte, attendu);
  return !!e && (e.juste || explication.trim().length >= 5);
}

export function MaCaisse() {
  const { me, lectureSeule } = useAuth();
  const toast = useToast();
  const online = useOnline();
  const qc = useQueryClient();
  const [fond, setFond] = useState(() => (me?.activeSite?.settings?.defaultFloat ? String(me.activeSite.settings.defaultFloat) : ''));
  const [compte, setCompte] = useState('');
  const [explication, setExplication] = useState('');
  const [cloture, setCloture] = useState<{ id: string; compte: number; ecart: number; paniers: number } | null>(null);
  const [nbAttente, setNbAttente] = useState(0);
  useEffect(() => {
    void listerAttente(me?.phone ?? '').then((l) => setNbAttente(l.length));
  }, [me?.phone]);

  const courante = useQuery({
    queryKey: ['caisse', 'courante'],
    queryFn: async () => {
      try {
        return await api<CashSession>('/api/cash_sessions/current');
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) return null;
        throw e;
      }
    },
  });
  const session = courante.data ?? null;
  const rapport = useQuery({
    queryKey: ['caisse', 'rapport', session?.id],
    queryFn: () => api<RapportCaisse>('/api/cash-report', { query: { session: session!.id } }),
    enabled: !!session,
  });
  const ventes = useQuery({
    queryKey: ['caisse', 'ventes', session?.id],
    queryFn: () => api<Hydra<Sale>>('/api/sales', { query: { cashSession: session!['@id'], itemsPerPage: 200 } }),
    enabled: !!session,
  });

  const ouvrir = async () => {
    const montant = parseInt(fond || '0', 10) || 0;
    try {
      if (online) await api('/api/cash_sessions', { method: 'POST', body: { openingFloat: montant } });
      else await enqueue('cash.open', { id: uuidv7(), openingFloat: montant, occurredAt: new Date().toISOString() });
      toast('Caisse ouverte.');
      setFond('');
      await qc.invalidateQueries({ queryKey: ['caisse'] });
    } catch (e) {
      toast(messageErreur(e));
    }
  };

  const r = rapport.data;
  const attendu = r?.expected.cash ?? session?.expectedCash ?? 0;
  const etat = etatComptage(compte, attendu);
  const valides = (ventes.data?.member ?? []).filter((v) => v.status !== 'cancelled');
  const casiers = valides.reduce((a, v) => a + v.lines.reduce((b, l) => b + l.quantity, 0), 0);

  const cloturer = async () => {
    if (!session || !etat) return;
    const compteN = parseInt(compte, 10) || 0;
    const body = { countedCash: compteN, justification: etat.juste ? null : explication.trim() };
    try {
      if (online) await api(`/api/cash_sessions/${session.id}/close`, { method: 'POST', body });
      else await enqueue('cash.close', { session: session['@id'], ...body, occurredAt: new Date().toISOString() });
      // Paniers en attente : supprimés à la clôture et signalés au gérant (point 26).
      const paniers = await viderALaCloture(me?.phone ?? '', me?.fullName ?? '');
      setNbAttente(0);
      setCloture({ id: session.id, compte: compteN, ecart: etat.ecart, paniers });
      setCompte('');
      setExplication('');
      await qc.invalidateQueries({ queryKey: ['caisse'] });
    } catch (e) {
      toast(messageErreur(e));
    }
  };

  if (cloture) {
    return (
      <EcranFin integre>
        <div className="ok"><Icon name="check" /></div>
        <h2>Caisse clôturée</h2>
        <p>Espèces comptées : <b>{fcfa(cloture.compte)}</b>{cloture.ecart ? ` · écart de ${fcfa(cloture.ecart)} signalé au gérant` : ' · compte juste'}.</p>
        <p>Le résumé de la journée est envoyé au gérant.</p>
        {cloture.paniers ? <p>{cloture.paniers} panier(s) en attente supprimé(s) : le gérant en est informé.</p> : null}
        <div className="acts">
          {online ? <AsyncButton type="button" className="btn big" onClick={() => ouvrirPdf(`/api/cash_sessions/${cloture.id}/report.pdf`)}>Imprimer le résumé</AsyncButton> : null}
          <Link className="btn pri big" to="/vente" onClick={() => setCloture(null)}>Retour aux ventes</Link>
        </div>
      </EcranFin>
    );
  }

  if (courante.isPending) return <Head titre="Ma caisse" sousTitre="Chargement…" />;

  if (!session) {
    return (
      <>
        <Head titre="Ma caisse" sousTitre="Votre caisse n’est pas ouverte" />
        <section className="card form" style={{ maxWidth: 420 }}>
          <h2>Ouvrir ma caisse</h2>
          <p className="sub">Comptez le fond de caisse au début du service. 0 est accepté.</p>
          <div className="field"><label htmlFor="fond">Fond de caisse (FCFA)</label><AmountInput id="fond" label="Fond de caisse" value={fond} onChange={setFond} /></div>
          <AsyncButton type="button" className="btn pri" disabled={lectureSeule} onClick={ouvrir}>Ouvrir ma caisse</AsyncButton>
        </section>
      </>
    );
  }

  return (
    <>
      <Head titre="Ma caisse" sousTitre={`${session.sellerName ?? me?.fullName ?? ''} · ouverte à ${time(session.openedAt)}`} />
      {nbAttente ? (
        <div className="banner warn">
          <Icon name="pause" />
          <span><b>{nbAttente} panier(s) en attente</b> sur cet appareil. À la clôture, ils sont supprimés et le gérant en est informé.</span>
          <Link className="btn sm" to="/vente/nouvelle">Les voir</Link>
        </div>
      ) : null}
      <div className="kpis g4">
        <Kpi label="Espèces attendues" icon="wallet" value={fcfa(attendu)} note={`Fond de caisse de ${fcfa(session.openingFloat)} compris`} />
        <Kpi label="MTN MoMo" icon="phone" tone="t-amber" value={fcfa(r?.expected.mtn_momo ?? 0)} note="Rapproché avec l’opérateur" />
        <Kpi label="Moov Money" icon="phone" tone="t-blue" value={fcfa(r?.expected.moov_money ?? 0)} note="Rapproché avec l’opérateur" />
        <Kpi label="À crédit" icon="users" tone="t-red" value={fcfa(r?.expected.credit ?? 0)} note="Ajouté au compte des clients" />
      </div>
      <div className="split">
        <section className="card">
          <h2>Compter les espèces</h2>
          <p className="sub">Comptez les billets et les pièces du tiroir, puis saisissez le total.</p>
          <div className="field"><label htmlFor="compte">Espèces comptées (FCFA)</label><AmountInput id="compte" label="Espèces comptées" value={compte} onChange={setCompte} /></div>
          {etat ? <div className={`change${etat.juste ? '' : ' neg'}`}><span>{etat.libelle}</span><b>{fcfa(Math.abs(etat.ecart))}</b></div> : null}
          {etat && !etat.juste ? (
            <div className="field" style={{ marginTop: 12 }}><label htmlFor="just">Explication de l’écart *</label><input className="input" id="just" placeholder="Ex. monnaie rendue en trop" value={explication} onChange={(e) => setExplication(e.target.value)} /></div>
          ) : null}
          <AsyncButton type="button" className="btn pri big" style={{ marginTop: 16 }} disabled={lectureSeule || !peutCloturer(compte, attendu, explication)} onClick={cloturer}>Clôturer ma caisse</AsyncButton>
        </section>
        <section className="card">
          <h2>Ma journée</h2>
          <p className="sub">Ventes de {session.sellerName ?? me?.fullName ?? ''} aujourd’hui</p>
          <div className="rows">
            <div className="row"><span>Ventes</span><b>{r?.salesCount ?? valides.length}</b></div>
            <div className="row"><span>Casiers vendus</span><b>{casiers}</b></div>
            <div className="row"><span>Espèces encaissées</span><b>{fcfa(Math.max(0, attendu - session.openingFloat))}</b></div>
            <div className="row"><span>Mobile money</span><b>{fcfa((r?.expected.mtn_momo ?? 0) + (r?.expected.moov_money ?? 0))}</b></div>
            <div className="row"><span>À crédit</span><b>{fcfa(r?.expected.credit ?? 0)}</b></div>
            <div className="row total"><span>Total vendu</span><b>{fcfa(r?.revenue ?? valides.reduce((a, v) => a + v.total, 0))}</b></div>
          </div>
          <Link className="btn block" to="/vente" style={{ marginTop: 12 }}>Voir mes ventes</Link>
        </section>
      </div>
    </>
  );
}
