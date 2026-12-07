import { useMemo, useState } from 'react';
import { Icon } from '@/theme/icons';
import { Link } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/api/http';
import { messageErreur } from '@/api/errors';
import type { Categorie, Hydra, StockCount, StockCountLine } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { AsyncButton } from '@/components/AsyncButton';
import { Drawer } from '@/components/Drawer';
import { ListPage } from '@/components/ListPage';
import { StatCards } from '@/components/StatCards';
import { useToast } from '@/components/Toast';
import { useCategories } from '@/offline/referentiel';
import { dateHeure, fcfa, MOTIFS_ECART, time } from '@/lib/format';

/**
 * Inventaires (maquette inventaire.html, point 21) : liste, détail, validation
 * par une autre personne que le compteur (le propriétaire peut valider son
 * propre comptage, point 19), motif par écart ou renvoi en recomptage. Le
 * magasinier ne voit ni le stock attendu, ni les écarts, ni les montants.
 */
export type FiltreInventaire = 'a_valider' | 'a_recompter' | 'valides' | 'tous';

export const MESSAGES_VIDES: Record<FiltreInventaire, string> = {
  a_valider: 'Rien à valider. Tout est à jour.',
  a_recompter: 'Rien à recompter.',
  valides: 'Aucun inventaire ne correspond.',
  tous: 'Aucun inventaire ne correspond.',
};

export function inventaireDansFiltre(v: StockCount, f: FiltreInventaire): boolean {
  return f === 'tous'
    || (f === 'a_valider' && v.status === 'counted')
    || (f === 'a_recompter' && v.status === 'to_recount')
    || (f === 'valides' && v.status === 'validated');
}

export function statutInventaire(v: StockCount): [string, string] {
  if (v.status === 'to_recount') return ['À recompter', 't-blue'];
  if (v.status === 'validated') return v.withDiscrepancy ? ['Validé avec écart', 't-red'] : ['Validé', 't-green'];
  return ['À valider', 't-amber'];
}

export function ecartLigne(l: StockCountLine): [number, number] {
  return [l.discrepancyFull ?? 0, l.discrepancyEmpty ?? 0];
}

export function aUnEcart(l: StockCountLine): boolean {
  const [p, v] = ecartLigne(l);
  return p !== 0 || v !== 0;
}

export function perimetre(v: Pick<StockCount, 'scope' | 'categories'>, categories: Categorie[]): string {
  if (v.scope === 'full') return 'Complet';
  const noms = v.categories.map((id) => categories.find((c) => c.id === id)?.label).filter(Boolean);
  return noms.length ? `Partiel · ${noms.join(', ')}` : 'Partiel';
}

/** Libellé signé : +2 pleins, −1 vide. */
export function signeUnite(n: number, unite?: string): string {
  const s = n > 0 ? '+' : n < 0 ? '−' : '';
  return `${s}${Math.abs(n)}${unite ? ` ${unite}${Math.abs(n) > 1 ? 's' : ''}` : ''}`;
}

function argent(n: number): string {
  return `${n > 0 ? '+' : ''}${fcfa(n)}`;
}

/**
 * Bouton du pied du validateur : renvoi si au moins une ligne est cochée,
 * sinon validation, désactivée tant qu'un écart n'a pas de motif.
 */
export function etatValidation(lignes: StockCountLine[], motifs: Record<string, string>, recompter: Record<string, boolean>) {
  const ecarts = lignes.filter(aUnEcart);
  const renvois = lignes.filter((l) => recompter[l.siteProductId]).length;
  const manquants = ecarts.filter((l) => !recompter[l.siteProductId] && !motifs[l.siteProductId]).length;
  return { renvois, manquants, ecarts: ecarts.length };
}

export function Inventaires({ nouveau }: { nouveau: string }) {
  const { me, hasRole } = useAuth();
  const gerant = hasRole('ROLE_MANAGER');
  const proprietaire = hasRole('ROLE_OWNER');
  const toast = useToast();
  const qc = useQueryClient();
  const categories = useCategories().items;
  const [q, setQ] = useState('');
  const [detail, setDetail] = useState<StockCount | null>(null);
  const [tout, setTout] = useState(false);
  const [motifs, setMotifs] = useState<Record<string, string>>({});
  const [recompter, setRecompter] = useState<Record<string, boolean>>({});

  const { data, isPending, error } = useQuery({ queryKey: ['inventaires'], queryFn: () => api<Hydra<StockCount>>('/api/stock_counts', { query: { itemsPerPage: 100 } }) });
  const tous = useMemo(() => data?.member ?? [], [data]);
  const [filtreChoisi, setFiltre] = useState<FiltreInventaire | null>(null);
  const filtre: FiltreInventaire = filtreChoisi ?? (gerant ? 'a_valider' : tous.some((v) => v.status === 'to_recount') ? 'a_recompter' : 'tous');

  const { data: apercu } = useQuery({
    queryKey: ['inventaire-apercu', detail?.id],
    queryFn: () => api<StockCount>(`/api/stock_counts/${detail!.id}/preview`),
    enabled: !!detail && gerant && detail.status !== 'validated',
  });
  const vu = gerant && detail && detail.status !== 'validated' ? apercu ?? null : detail;

  const liste = tous.filter((v) => inventaireDansFiltre(v, filtre)
    && (!q || `${v.number} ${perimetre(v, categories)} ${v.zoneLabel ?? ''} ${v.countedByName ?? ''}`.toLowerCase().includes(q.toLowerCase())));
  const compte = (f: FiltreInventaire) => {
    const l = tous.filter((v) => inventaireDansFiltre(v, f));
    return { n: l.length, produits: l.reduce((a, v) => a + v.lines.length, 0) };
  };
  const estLeMien = (v: StockCount) => !!me && v.countedByName === me.fullName;
  const peutValider = (v: StockCount) => gerant && v.status === 'counted' && (!estLeMien(v) || proprietaire);

  const ouvrir = (v: StockCount) => {
    setDetail(v);
    setTout(false);
    setMotifs({});
    setRecompter({});
  };

  const envoyer = async (v: StockCount) => {
    const lignes = vu?.lines ?? [];
    const { renvois } = etatValidation(lignes, motifs, recompter);
    try {
      if (renvois) {
        await api(`/api/stock_counts/${v.id}/validate`, { method: 'POST', body: { reasons: {}, recount: Object.keys(recompter).filter((k) => recompter[k]) } });
        toast(`${renvois} produit(s) renvoyé(s) en recomptage à ${v.countedByName ?? 'la personne qui a compté'}.`);
      } else {
        const r = await api<StockCount>(`/api/stock_counts/${v.id}/validate`, { method: 'POST', body: { reasons: motifs } });
        const ecarts = r.lines.filter(aUnEcart);
        toast(ecarts.length
          ? `Inventaire ${r.number} validé : stock corrigé sur ${ecarts.length} produit(s), valeur ${argent(ecarts.reduce((a, l) => a + (l.discrepancyValue ?? 0), 0))}.`
          : `Inventaire ${r.number} validé : aucun écart.`);
      }
      setDetail(null);
      await qc.invalidateQueries({ queryKey: ['inventaires'] });
      await qc.invalidateQueries({ queryKey: ['badges'] });
    } catch (e) {
      toast(messageErreur(e));
    }
  };

  const infos = (v: StockCount) => (
    <div className="rows">
      <div className="row"><span>Périmètre</span><b>{perimetre(v, categories)}</b></div>
      <div className="row"><span>Zone</span><b>{v.zoneLabel ?? 'Tout le dépôt'}</b></div>
      <div className="row"><span>Compté par</span><b>{v.countedByName ?? '—'} · {dateHeure(v.occurredAt)}</b></div>
      {v.validatedByName ? <div className="row"><span>Validé par</span><b>{v.validatedByName}{v.selfValidated ? ' (compté et validé par la même personne)' : ''}</b></div> : null}
      <div className="row"><span>Statut</span><b>{statutInventaire(v)[0]}</b></div>
    </div>
  );

  const detailMagasinier = (v: StockCount) => {
    const aFaire = v.lines.filter((l) => l.recount);
    return (
      <>
        {infos(v)}
        {v.status === 'to_recount' ? <div className="banner warn">Le gérant vous demande de recompter {aFaire.length} produit(s) : {aFaire.map((l) => l.productName).join(', ')}.</div> : null}
        <div className="tbl"><table style={{ minWidth: 0 }}>
          <thead><tr><th>Produit</th><th>Heure</th><th className="num">Pleins</th><th className="num">Vides</th></tr></thead>
          <tbody>{v.lines.map((l) => (
            <tr key={l.siteProductId}>
              <td><span className="main-t">{l.productName}{l.recount ? <> <span className="badge t-blue">À recompter</span></> : null}</span><span className="sub-t">{l.format ?? ''}</span></td>
              <td>{time(l.countedAt)}</td>
              <td className="num">{l.countedFull}</td>
              <td className="num">{l.countedEmpty ?? '—'}</td>
            </tr>
          ))}</tbody>
        </table></div>
      </>
    );
  };

  const detailGerant = (v: StockCount) => {
    const lignes = v.lines;
    const ecarts = lignes.filter(aUnEcart);
    const montrees = tout ? lignes : ecarts;
    const reste = lignes.length - ecarts.length;
    const valider = peutValider(v);
    const total = ecarts.reduce((a, l) => a + (l.discrepancyValue ?? 0), 0);
    return (
      <>
        {infos(v)}
        {estLeMien(v) && v.status === 'counted' && !proprietaire ? <div className="banner warn">Vous avez compté cet inventaire : il doit être validé par une autre personne. Seul le propriétaire peut valider son propre comptage.</div> : null}
        {v.status === 'to_recount' ? <div className="banner info">En attente du recomptage par le magasinier. Les lignes renvoyées sont marquées « À recompter ».</div> : null}
        <div className="iv-lines">
          {montrees.length ? montrees.map((l) => {
            const [ep, ev] = ecartLigne(l);
            const ecart = aUnEcart(l);
            const rc = recompter[l.siteProductId] ?? l.recount;
            const h = time(l.countedAt);
            return (
              <div key={l.siteProductId} className={`iv-line${ecart ? ' gap' : ''}${rc ? ' rc' : ''}`}>
                <div className="iv-h">
                  <span><b>{l.productName}</b> <span className="pu">{l.format ?? ''}</span></span>
                  {ecart ? <span className={`badge ${rc ? 't-blue' : ep < 0 || ev < 0 ? 't-red' : 't-amber'}`}>{rc ? 'À recompter' : argent(l.discrepancyValue ?? 0)}</span> : <span className="badge t-green">Juste</span>}
                </div>
                <div className="iv-g">
                  <div><span>Compté à {h}</span><b>{l.countedFull}{l.countedEmpty === null ? '' : ` · ${l.countedEmpty} vides`}</b>{l.clockCorrected ? <small>Heure de l’appareil corrigée</small> : null}</div>
                  <div><span>Attendu à {h}</span><b>{l.expectedFull ?? '—'}{l.deposit && l.expectedEmpty !== null && l.expectedEmpty !== undefined ? ` · ${l.expectedEmpty} vides` : ''}</b>
                    {l.sinceFull ? <small>Depuis : {signeUnite(l.sinceFull)} ({l.sinceFull < 0 ? 'ventes' : 'achat'}), sans effet sur l’écart</small> : null}</div>
                  <div><span>Écart</span><b className={ecart ? 'neg' : ''}>{signeUnite(ep, 'plein')}{l.deposit ? ` · ${signeUnite(ev, 'vide')}` : ''}</b>
                    {l.correctedFromFull !== null && l.correctedFromFull !== undefined ? <small>Corrigé par une opération synchronisée (avant : {signeUnite(l.correctedFromFull)})</small> : null}
                    {l.firstCountFull !== null && l.firstCountFull !== undefined ? <small>Premier comptage : {l.firstCountFull}</small> : null}</div>
                </div>
                {ecart && valider ? (
                  <div className="iv-act">
                    <label className="sr" htmlFor={`mo-${l.siteProductId}`}>Motif de l’écart {l.productName}</label>
                    <select className="input" id={`mo-${l.siteProductId}`} disabled={!!recompter[l.siteProductId]} value={motifs[l.siteProductId] ?? ''} onChange={(e) => setMotifs({ ...motifs, [l.siteProductId]: e.target.value })}>
                      <option value="">Motif de l’écart…</option>
                      {Object.entries(MOTIFS_ECART).map(([k, lib]) => <option key={k} value={k}>{lib}</option>)}
                    </select>
                    <label className="chk"><input type="checkbox" checked={!!recompter[l.siteProductId]} onChange={(e) => setRecompter({ ...recompter, [l.siteProductId]: e.target.checked })} /><span>À recompter</span></label>
                  </div>
                ) : ecart && l.reason ? <div className="iv-mo">Motif : <b>{MOTIFS_ECART[l.reason] ?? l.reason}</b></div> : null}
              </div>
            );
          }) : <p className="nores" style={{ padding: 20 }}>Aucun écart : le comptage correspond au stock attendu.</p>}
        </div>
        {reste && ecarts.length ? <button type="button" className="link" onClick={() => setTout(!tout)}>{tout ? `Masquer les ${reste} produits sans écart` : `Voir aussi les ${reste} produits sans écart`}</button> : null}
        <div className="rows"><div className="row total"><span>Valeur des écarts</span><b>{argent(total)}</b></div></div>
        {valider ? <p className="hint" style={{ margin: 0, fontSize: 12.5, color: 'var(--muted)' }}>Pour chaque écart : un motif, ou « À recompter » si le chiffre vous semble faux. Le recomptage se fait à l’aveugle.</p> : null}
      </>
    );
  };

  const pied = () => {
    if (!detail) return undefined;
    if (!gerant) {
      return detail.status === 'to_recount'
        ? <><button type="button" className="btn" onClick={() => setDetail(null)}>Fermer</button><Link className="btn pri" to={`${nouveau}?recompter=${detail.id}`}>Recompter maintenant</Link></>
        : <button type="button" className="btn" onClick={() => setDetail(null)}>Fermer</button>;
    }
    if (!peutValider(detail) || !vu) return <button type="button" className="btn" onClick={() => setDetail(null)}>Fermer</button>;
    const { renvois, manquants } = etatValidation(vu.lines, motifs, recompter);
    return (
      <>
        <button type="button" className="btn" onClick={() => setDetail(null)}>Plus tard</button>
        <AsyncButton type="button" className="btn pri" disabled={!renvois && manquants > 0} title={!renvois && manquants ? `${manquants} écart(s) sans motif` : ''} onClick={() => envoyer(detail)}>
          {renvois ? `Envoyer en recomptage (${renvois})` : 'Valider l’inventaire'}
        </AsyncButton>
      </>
    );
  };

  return (
    <>
      <ListPage<StockCount>
        titre="Inventaire"
        sousTitre={gerant ? 'Comptages du site, à valider par une autre personne que le compteur' : 'Vos comptages · vous ne voyez ni le stock attendu ni les écarts'}
        action={<Link className="btn pri big" to={nouveau}><Icon name="plus" />Nouvel inventaire</Link>}
        stats={<>
          <div className="banner info">{gerant
            ? <span>Le stock attendu est celui de <b>l’heure où chaque ligne a été comptée</b> : on peut compter pendant que le dépôt vend, les ventes faites ensuite ne créent pas d’écart.</span>
            : 'Comptez ce qui est vraiment là. Le gérant compare au stock attendu et valide, ou vous renvoie des lignes à recompter.'}</div>
          <StatCards actif={filtre} onChange={(k) => setFiltre(k as FiltreInventaire)} items={([['a_valider', 'À valider'], ['a_recompter', 'À recompter'], ['valides', 'Validés'], ['tous', 'Tous']] as [FiltreInventaire, string][])
            .map(([key, label]) => ({ key, label, count: compte(key).n, value: <>{compte(key).produits} <small>produits</small></> }))} />
        </>}
        toolbar={<div className="search"><input className="input" aria-label="Rechercher" placeholder="N° d’inventaire, catégorie, zone ou compteur" value={q} onChange={(e) => setQ(e.target.value)} /></div>}
        colonnes={[
          { titre: 'Inventaire', rendu: (v) => <><span className="main-t">{v.number}</span><span className="sub-t">{dateHeure(v.occurredAt)}</span></> },
          { titre: 'Périmètre', rendu: (v) => <><span className="main-t">{perimetre(v, categories)}</span><span className="sub-t">{v.zoneLabel ? `Zone : ${v.zoneLabel}` : 'Tout le dépôt'}</span></> },
          { titre: 'Produits', num: true, rendu: (v) => v.lines.length },
          ...(gerant ? [{ titre: 'Écarts', num: true, rendu: (v: StockCount) => {
            if (v.status !== 'validated') return '—';
            const e = v.lines.filter(aUnEcart);
            return e.length ? <><span className="main-t">{e.length} produit{e.length > 1 ? 's' : ''}</span><span className="sub-t">{argent(v.discrepanciesValue ?? 0)}</span></> : <span className="badge t-green">Aucun</span>;
          } }] : []),
          { titre: 'Compté par', rendu: (v) => v.countedByName ?? '—' },
          { titre: 'Statut', rendu: (v) => <span className={`badge ${statutInventaire(v)[1]}`}>{statutInventaire(v)[0]}</span> },
          { titre: '', num: true, rendu: (v) => (peutValider(v)
            ? <button type="button" className="btn sm pri" onClick={(e) => { e.stopPropagation(); ouvrir(v); }}>Valider</button>
            : !gerant && v.status === 'to_recount' ? <Link className="btn sm pri" to={`${nouveau}?recompter=${v.id}`} onClick={(e) => e.stopPropagation()}>Recompter</Link> : null) },
        ]}
        lignes={liste}
        onLigne={ouvrir}
        chargement={isPending}
        erreur={error}
        vide={q ? 'Aucun inventaire ne correspond.' : MESSAGES_VIDES[filtre]}
      />
      <Drawer large titre={detail ? `Inventaire ${detail.number}` : 'Inventaire'} open={!!detail} onClose={() => setDetail(null)} footer={pied()}>
        {detail ? (gerant ? (vu ? detailGerant(vu) : <p>Calcul des écarts…</p>) : detailMagasinier(detail)) : null}
      </Drawer>
    </>
  );
}
