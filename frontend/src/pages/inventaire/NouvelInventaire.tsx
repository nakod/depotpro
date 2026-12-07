import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/api/http';
import { messageErreur } from '@/api/errors';
import type { Hydra, SiteProduct, StockCount, StockZone } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { AsyncButton } from '@/components/AsyncButton';
import { EcranFin } from '@/components/EcranFin';
import { Icon } from '@/theme/icons';
import { Drawer } from '@/components/Drawer';
import { useToast } from '@/components/Toast';
import { Dot } from '@/components/ui';
import { EditorLayout } from '@/layout/EditorLayout';
import { time } from '@/lib/format';
import { uuidv7 } from '@/lib/uuid';
import { cleBrouillon, ecrire, effacer, lire } from '@/offline/db';
import { enqueue } from '@/offline/queue';
import { useCategories, useProduits } from '@/offline/referentiel';
import { useOnline } from '@/offline/useOnline';

/**
 * Nouvel inventaire plein écran (maquette nouvel-inventaire.html, point 21) :
 * 1. Périmètre (complet ou partiel, zone facultative) → 2. Comptage à
 * l'aveugle, heure gardée par ligne → 3. Envoyé. Recomptage (?recompter={id}) :
 * seulement les lignes renvoyées par le validateur. Hors ligne : file d'envoi.
 */
export interface Compte {
  f: number | null;
  e: number | null;
  /** Heure de la dernière saisie (ISO) : le serveur calcule l'attendu à cette heure. */
  h: string;
}

interface Draft {
  num?: string;
  scope: 'full' | 'partial';
  cats: string[];
  zone: string;
  counts: Record<string, Compte>;
}

const VIDE: Draft = { scope: 'full', cats: [], zone: '', counts: {} };

export function categorieDe(p: SiteProduct): string {
  return (p.category ?? '').split('/').pop() ?? '';
}

export function produitsDuPerimetre(produits: SiteProduct[], scope: 'full' | 'partial', cats: string[]): SiteProduct[] {
  return produits.filter((p) => scope === 'full' || cats.includes(categorieDe(p)));
}

export function estCompte(p: Pick<SiteProduct, 'id' | 'deposit'>, counts: Record<string, Compte>): boolean {
  const c = counts[p.id];
  return !!c && c.f !== null && (!p.deposit || c.e !== null);
}

/** Saisie d'un chiffre : vide = effacé, jamais négatif ; l'heure est celle de la saisie. */
export function saisir(counts: Record<string, Compte>, id: string, champ: 'f' | 'e', valeur: number | null, maintenant = new Date()): Record<string, Compte> {
  const c = { ...(counts[id] ?? { f: null, e: null, h: '' }) };
  c[champ] = valeur === null || Number.isNaN(valeur) ? null : Math.max(0, valeur);
  const suite = { ...counts };
  if (c.f === null && c.e === null) delete suite[id];
  else suite[id] = { ...c, h: maintenant.toISOString() };
  return suite;
}

/** « Il n'y en a pas » : les produits non comptés passent à 0. */
export function completerAZero(produits: SiteProduct[], counts: Record<string, Compte>, maintenant = new Date()): Record<string, Compte> {
  let suite = counts;
  for (const p of produits) {
    if (estCompte(p, suite)) continue;
    const c = suite[p.id];
    suite = saisir(suite, p.id, 'f', c?.f ?? 0, maintenant);
    if (p.deposit) suite = saisir(suite, p.id, 'e', suite[p.id]?.e ?? 0, maintenant);
  }
  return suite;
}

/** Lignes envoyées : seulement les produits comptés du périmètre, avec leur heure. */
export function lignesComptage(produits: SiteProduct[], counts: Record<string, Compte>) {
  return produits.filter((p) => estCompte(p, counts)).map((p) => {
    const c = counts[p.id]!;
    return { siteProduct: p['@id'], quantity: c.f ?? 0, emptyCrates: p.deposit ? c.e ?? 0 : null, countedAt: c.h || new Date().toISOString() };
  });
}

export function corpsInventaire(id: string, d: Draft, produits: SiteProduct[], zones: StockZone[]): Record<string, unknown> {
  return {
    id,
    scope: d.scope,
    categories: d.scope === 'partial' ? d.cats.map((c) => `/api/categories/${c}`) : [],
    zone: zones.find((z) => z.id === d.zone)?.['@id'] ?? null,
    occurredAt: new Date().toISOString(),
    lines: lignesComptage(produitsDuPerimetre(produits, d.scope, d.cats), d.counts),
  };
}

function Compteur({ p, champ, valeur, onChange, unite }: { p: SiteProduct; champ: 'f' | 'e'; valeur: number | null; onChange: (champ: 'f' | 'e', v: number | null) => void; unite: string }) {
  return (
    <span className="qty">
      <button type="button" aria-label={`Un ${unite} de moins (${p.name})`} onClick={() => onChange(champ, valeur === null ? 0 : valeur - 1)}><Icon name="minus" /></button>
      <input type="text" inputMode="numeric" autoComplete="off" placeholder="—" value={valeur ?? ''} aria-label={`${unite}s comptés ${p.name} ${p.format ?? ''}`}
        onChange={(e) => { const d = e.target.value.replace(/\D/g, ''); onChange(champ, d === '' ? null : parseInt(d, 10)); }} />
      <button type="button" aria-label={`Un ${unite} de plus (${p.name})`} onClick={() => onChange(champ, valeur === null ? 1 : valeur + 1)}><Icon name="plus" /></button>
    </span>
  );
}

export function NouvelInventaire({ liste }: { liste: string }) {
  const { me, hasRole } = useAuth();
  const gerant = hasRole('ROLE_MANAGER');
  const toast = useToast();
  const online = useOnline();
  const [params] = useSearchParams();
  const recompterId = params.get('recompter');
  const recomptage = !!recompterId;
  const cle = cleBrouillon(recomptage ? `inventaire-rc-${recompterId}` : 'inventaire-v2', me?.phone ?? '');
  const catalogue = useProduits().items.filter((p) => p.active !== false);
  const categories = useCategories().items;
  const { data: zones = [] } = useQuery({ queryKey: ['zones'], queryFn: () => api<Hydra<StockZone>>('/api/stock_zones').then((r) => r.member), enabled: online });
  const { data: source } = useQuery({ queryKey: ['inventaire', recompterId], queryFn: () => api<StockCount>(`/api/stock_counts/${recompterId}`), enabled: recomptage });

  const [d, setD] = useState<Draft>(VIDE);
  const [step, setStep] = useState(1);
  const [q, setQ] = useState('');
  const [vue, setVue] = useState<'todo' | 'ok' | 'tous'>('tous');
  const [garder, setGarder] = useState<Record<string, boolean>>({});
  const [charge, setCharge] = useState(false);
  const [manquants, setManquants] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [fin, setFin] = useState<{ number: string; n: number; f: number; e: number } | null>(null);

  useEffect(() => {
    void lire<Draft>(cle).then((x) => {
      if (x && Object.keys(x.counts ?? {}).length) {
        setD({ ...VIDE, ...x });
        if (!recomptage) setStep(2);
        toast('Comptage en cours repris (brouillon gardé sur l’appareil).');
      }
      setCharge(true);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle]);
  useEffect(() => {
    if (charge) void ecrire(cle, d);
  }, [cle, d, charge]);

  const perimetreProduits = useMemo(() => {
    if (recomptage) {
      const ids = (source?.lines ?? []).filter((l) => l.recount).map((l) => l.siteProductId);
      return catalogue.filter((p) => ids.includes(p.id));
    }
    return produitsDuPerimetre(catalogue, d.scope, d.cats);
  }, [recomptage, source, catalogue, d.scope, d.cats]);
  const faits = perimetreProduits.filter((p) => estCompte(p, d.counts));
  const aFaire = perimetreProduits.filter((p) => !estCompte(p, d.counts));
  const pleins = perimetreProduits.reduce((a, p) => a + (d.counts[p.id]?.f ?? 0), 0);
  const vides = perimetreProduits.reduce((a, p) => a + (d.counts[p.id]?.e ?? 0), 0);
  const etapeComptage = recomptage ? 1 : 2;
  const nomZone = zones.find((z) => z.id === d.zone)?.label;
  const libellePerimetre = d.scope === 'full' ? 'Inventaire complet' : `Partiel · ${d.cats.map((c) => categories.find((x) => x.id === c)?.label ?? '').filter(Boolean).join(', ')}`;

  const maj = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));
  const changer = (id: string) => (champ: 'f' | 'e', v: number | null) => {
    setGarder((g) => ({ ...g, [id]: true }));
    setD((x) => ({ ...x, counts: saisir(x.counts, id, champ, v) }));
  };

  const terminer = async (counts: Record<string, Compte>) => {
    if (envoi) return;
    setEnvoi(true);
    const final = { ...d, counts };
    try {
      let number = '(envoyé au retour du réseau)';
      if (recomptage) {
        const body = { stockCount: `/api/stock_counts/${recompterId}`, occurredAt: new Date().toISOString(), lines: lignesComptage(perimetreProduits, counts) };
        if (online) number = (await api<StockCount>(`/api/stock_counts/${recompterId}/recount`, { method: 'POST', body })).number;
        else await enqueue('stock_count.recount', body);
      } else {
        const body = corpsInventaire(uuidv7(), final, catalogue, zones);
        if (online) number = (await api<StockCount>('/api/stock_counts', { method: 'POST', body })).number;
        else await enqueue('stock_count.count', body);
      }
      setFin({ number: recomptage ? source?.number ?? number : number, n: perimetreProduits.filter((p) => estCompte(p, counts)).length, f: pleins, e: vides });
      await effacer(cle);
      setD(VIDE);
      setStep(recomptage ? 2 : 3);
    } catch (e) {
      toast(messageErreur(e));
    } finally {
      setEnvoi(false);
    }
  };

  const envoyer = () => {
    if (aFaire.length) setManquants(true);
    else void terminer(d.counts);
  };

  if (fin) {
    return (
      <EcranFin>
        <div className="ok"><Icon name="check" /></div>
        <h2>{recomptage ? `Recomptage de ${fin.number} envoyé` : `Inventaire ${fin.number} envoyé`}</h2>
        <p>{fin.n} produit(s) · {fin.f} casier(s) plein(s) · {fin.e} vide(s){nomZone ? ` · ${nomZone}` : ''}.</p>
        <p>Le stock ne bouge qu’à la validation, par une autre personne que vous. {gerant ? '' : 'Le gérant peut vous renvoyer des lignes à recompter.'}</p>
        <div className="acts">
          <Link className="btn big" to={liste}><Icon name="back" />Retour aux inventaires</Link>
          <Link className="btn pri big" to={liste.replace(/\/?$/, '/nouveau')} onClick={() => { setFin(null); setStep(1); }}><Icon name="plus" />Nouvel inventaire</Link>
        </div>
      </EcranFin>
    );
  }

  const parCategorie = categories.map((c) => ({ c, n: catalogue.filter((p) => categorieDe(p) === c.id).length })).filter((x) => x.n > 0);
  const normal = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const visibles = perimetreProduits.filter((p) => (vue === 'tous' || (vue === 'todo' ? !estCompte(p, d.counts) || garder[p.id] : estCompte(p, d.counts)))
    && (!q || normal(`${p.name} ${p.format ?? ''} ${p.categoryLabel ?? ''} ${p.barcode ?? ''}`).includes(normal(q))));

  const comptage = (
    <>
      {recomptage ? <div className="banner warn"><Icon name="alert" /><span>Le gérant vous demande de recompter ces produits. Comptez à nouveau, sans vous fier au premier chiffre.</span></div> : null}
      <section className="box card" aria-labelledby="t-c">
        <div className="box-t"><b id="t-c">{recomptage ? 'Produits à recompter' : 'Comptage'}</b><span style={{ fontSize: 12.5, color: 'var(--muted)' }}>{recomptage ? source?.number ?? '' : libellePerimetre}{nomZone ? ` · ${nomZone}` : ''}</span></div>
        <div className="search" style={{ maxWidth: 'none' }}><Icon name="search" /><input className="input" aria-label="Rechercher un produit" placeholder="Rechercher ou scanner un code-barres" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="pick-cats">
          {([['todo', 'À compter', aFaire.length], ['ok', 'Comptés', faits.length], ['tous', 'Tous', perimetreProduits.length]] as const).map(([k, lib, n]) => (
            <button key={k} type="button" className={`chip${vue === k ? ' on' : ''}`} aria-pressed={vue === k} onClick={() => { setVue(k); setGarder({}); }}>{lib} <small>{n}</small></button>
          ))}
        </div>
        <p className="hint" style={{ margin: 0, fontSize: 12.5, color: 'var(--muted)' }}>« − » sur un produit non compté met 0. L’heure de chaque ligne est gardée : le stock attendu sera celui de cette heure.</p>
        <div className="cnt-list">
          {visibles.length === 0 ? <div className="empty">{vue === 'todo' && !q ? 'Tout est compté. Vérifiez la feuille, puis envoyez.' : 'Aucun produit ne correspond.'}</div> : visibles.map((p, i) => {
            const c = d.counts[p.id];
            const ok = estCompte(p, d.counts);
            const groupe = i === 0 || visibles[i - 1]!.categoryLabel !== p.categoryLabel;
            return (
              <div key={p.id}>
                {groupe ? <div className="cnt-grp">{p.categoryLabel}</div> : null}
                <div className={`cnt-row${ok ? ' ok' : ''}`}>
                  <div className="cnt-p"><Dot color={p.color} textColor={p.textColor} abbreviation={p.abbreviation} /><span><b>{p.name}</b><span>{p.format ?? ''} · {ok ? `compté à ${time(c!.h)}` : c ? 'en cours' : 'non compté'}</span></span></div>
                  <div className="cnt-c">
                    <label><span>Pleins</span><Compteur p={p} champ="f" valeur={c?.f ?? null} onChange={changer(p.id)} unite="plein" /></label>
                    {p.deposit ? <label><span>Vides</span><Compteur p={p} champ="e" valeur={c?.e ?? null} onChange={changer(p.id)} unite="vide" /></label> : null}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );

  const perimetre = (
    <>
      <div className="banner info"><Icon name="info" /><span><b>Comptage à l’aveugle</b> : comptez ce qui est vraiment là. Vous ne verrez pas le stock attendu ; {gerant ? 'une autre personne' : 'le gérant'} comparera et validera.</span></div>
      <section className="box card" aria-labelledby="t-sc">
        <div className="box-t"><b id="t-sc">Que comptez-vous ?</b></div>
        <div className="scopes">
          <button type="button" className={`scope${d.scope === 'full' ? ' on' : ''}`} aria-pressed={d.scope === 'full'} onClick={() => maj({ scope: 'full' })}>
            <span><b>Inventaire complet</b><span>Tous les produits du site · {catalogue.length} produits. Avant l’envoi, l’écran vous montre ceux qui n’ont pas été comptés.</span></span>
          </button>
          <button type="button" className={`scope${d.scope === 'partial' ? ' on' : ''}`} aria-pressed={d.scope === 'partial'} onClick={() => maj({ scope: 'partial' })}>
            <span><b>Inventaire partiel</b><span>Une ou plusieurs catégories, pour un contrôle rapide (par exemple les bières chaque soir).</span></span>
          </button>
        </div>
        {d.scope === 'partial' ? (
          <div className="field"><span className="lbl">Catégories à compter</span>
            <div className="pick-cats">{parCategorie.map(({ c, n }) => {
              const on = d.cats.includes(c.id);
              return <button key={c.id} type="button" className={`chip${on ? ' on' : ''}`} aria-pressed={on} onClick={() => maj({ cats: on ? d.cats.filter((x) => x !== c.id) : [...d.cats, c.id] })}>{c.label} <small>{n}</small></button>;
            })}</div>
          </div>
        ) : null}
      </section>
      {zones.length ? (
        <section className="box card" aria-labelledby="t-z">
          <div className="box-t"><b id="t-z">Où comptez-vous ?</b><span style={{ fontSize: 12.5, color: 'var(--muted)' }}>Facultatif</span></div>
          <div className="pick-cats">
            {[{ id: '', label: 'Tout le dépôt' }, ...zones].map((z) => (
              <button key={z.id} type="button" className={`chip${d.zone === z.id ? ' on' : ''}`} aria-pressed={d.zone === z.id} onClick={() => maj({ zone: z.id })}>{z.label}</button>
            ))}
          </div>
          <span className="hint" style={{ fontSize: 12.5, color: 'var(--muted)' }}>Si un produit est rangé à plusieurs endroits, faites un inventaire par zone : les quantités s’additionnent à la validation.</span>
        </section>
      ) : null}
    </>
  );

  const feuille = (
    <div className="paper">
      <div className="paper-h">
        <div className="t"><h2>Feuille de comptage</h2><span className="meta">{recomptage ? source?.number ?? '' : 'Nouvel inventaire'}</span></div>
        <div className="meta">{me?.activeSite?.name}{nomZone ? ` · ${nomZone}` : ''}</div>
        <div className="meta">Compté par : <b style={{ color: 'var(--ink)' }}>{me?.fullName}</b></div>
      </div>
      <div className="paper-b">
        {faits.length ? faits.map((p) => (
          <div className="line" key={p.id}>
            <div><b>{p.name}</b> <span className="pu">{(p.format ?? '').split(' · ')[0]} · {time(d.counts[p.id]!.h)}</span></div>
            <div className="st">{d.counts[p.id]!.f}{p.deposit ? <span className="pu"> + {d.counts[p.id]!.e} v.</span> : null}</div>
          </div>
        )) : <div className="empty">Les produits comptés s’affichent ici.</div>}
      </div>
      <div className="paper-f"><div className="rows">
        <div className="row"><span>Produits comptés</span><b>{faits.length} / {perimetreProduits.length}</b></div>
        <div className="row"><span>Casiers pleins</span><b>{pleins}</b></div>
        <div className="row"><span>Casiers vides</span><b>{vides}</b></div>
        {aFaire.length && step === etapeComptage ? <div className="row"><span>Pas encore comptés</span><b style={{ color: 'var(--amber)' }}>{aFaire.length}</b></div> : null}
      </div></div>
    </div>
  );

  const debut = !recomptage && step === 1;
  const okPerimetre = d.scope === 'full' || d.cats.length > 0;

  return (
    <>
      <EditorLayout
        titre={recomptage ? `Recomptage ${source?.number ?? ''}` : 'Nouvel inventaire'}
        brouillon="Brouillon gardé sur l’appareil"
        etapes={recomptage ? ['Recomptage', 'Envoyé'] : ['Périmètre', 'Comptage', 'Envoyé']}
        etape={step}
        retour={liste}
        libelleTotal={debut ? 'À compter' : 'Comptés'}
        total={debut ? `${perimetreProduits.length} produits` : `${faits.length} / ${perimetreProduits.length}`}
        onVider={debut ? undefined : () => maj({ counts: {} })}
        libelleDocument="Feuille"
        document={debut ? undefined : feuille}
        actions={debut ? (
          <button type="button" className="btn pri big" disabled={!okPerimetre} title={okPerimetre ? '' : 'Choisissez au moins une catégorie'} onClick={() => { setStep(2); setVue('tous'); setGarder({}); }}><Icon name="scale" />Commencer le comptage</button>
        ) : (
          <>
            {recomptage ? null : <button type="button" className="btn big" onClick={() => setStep(1)}><Icon name="back" /><span>Périmètre</span></button>}
            <AsyncButton type="button" className="btn pri big" disabled={envoi || (!faits.length && !Object.keys(d.counts).length)} onClick={envoyer}>
              <Icon name="send" />{envoi ? 'Envoi…' : recomptage ? 'Envoyer le recomptage' : 'Envoyer pour validation'}
            </AsyncButton>
          </>
        )}
      >
        {debut ? perimetre : comptage}
      </EditorLayout>
      <Drawer
        titre={`${aFaire.length} produit(s) pas encore compté(s)`}
        open={manquants}
        onClose={() => setManquants(false)}
        footer={<>
          <button type="button" className="btn" onClick={() => { setManquants(false); setVue('todo'); setGarder({}); setQ(''); }}>Les compter</button>
          <button type="button" className="btn pri" onClick={() => { setManquants(false); const c = completerAZero(aFaire, d.counts); setD((x) => ({ ...x, counts: c })); void terminer(c); }}>Il n’y en a pas : envoyer</button>
        </>}
      >
        <p style={{ margin: 0 }}>{recomptage ? 'Ces produits sont à recompter :' : d.scope === 'full' ? 'Dans un inventaire complet, chaque produit du site doit avoir un chiffre :' : 'Ces produits font partie des catégories choisies :'}</p>
        <div className="plist">{aFaire.map((p) => (
          <div className="pitem" style={{ cursor: 'default' }} key={p.id}><span className="ini">{p.abbreviation ?? p.name.slice(0, 2)}</span><span><b>{p.name}</b><span>{p.format ?? ''}{d.counts[p.id]?.f !== null && d.counts[p.id] && p.deposit ? ' · vides non comptés' : ''}</span></span></div>
        ))}</div>
        <div className="banner info"><Icon name="info" /><span>S’il n’y en a vraiment aucun, choisissez « Il n’y en a pas » : ils seront comptés à 0.</span></div>
      </Drawer>
    </>
  );
}
