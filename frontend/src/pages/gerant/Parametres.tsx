import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { api } from '@/api/http';
import { ApiError, messageErreur } from '@/api/errors';
import type { Site, Hydra, Product } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { useToast } from '@/components/Toast';
import { Champ, Head, Modal, Tabs } from '@/components/ui';
import { CATEGORIES, fcfa } from '@/lib/format';
import { rafraichirReferentiel } from '@/offline/referentiel';
import { useOnline } from '@/offline/useOnline';
import { AsyncButton } from '@/components/AsyncButton';

const ALERTES: [string, string, string][] = [
  ['low_stock', 'Stock bas', 'Un produit passe sous son seuil'],
  ['negative_stock', 'Stock négatif', 'Ventes hors ligne au-delà du stock'],
  ['count_discrepancy', "Écart d'inventaire", 'Validé avec motif et valeur'],
  ['receipt_discrepancy', 'Écart de réception', 'Compté différent du facturé'],
  ['cash_discrepancy', 'Écart de caisse', 'À la clôture de chaque caisse'],
  ['credit_limit_exceeded', 'Plafond de crédit dépassé', 'Client au-delà de son plafond'],
  ['off_hours', 'Activité hors horaires', 'Vente en dehors des équipes'],
  ['sale_cancellation', 'Annulation de ticket', 'Ticket annulé par un gérant'],
  ['unmatched_payment', 'Paiement mobile non rapproché', 'MoMo / Moov non confirmé'],
  ['rejected_operation', 'Opération rejetée', 'Synchronisation hors ligne refusée'],
  ['code_request', 'Code oublié', 'Un membre demande un nouveau code'],
];

/**
 * Paramètres du site (maquette parametres.html) : informations, consigne,
 * catalogue et prix, alertes WhatsApp. L'IFU et le RCCM sont ceux de la
 * compagnie (page « Ma compagnie » du propriétaire).
 */
export function Parametres() {
  const { me, lectureSeule } = useAuth();
  const toast = useToast();
  const online = useOnline();
  const qc = useQueryClient();
  const [onglet, setOnglet] = useState<'site' | 'prix' | 'alerts'>('site');
  const depotQ = useQuery({ queryKey: ['site', me?.activeSite?.id], queryFn: () => api<Site>(`/api/sites/${me!.activeSite!.id}`), enabled: !!me?.activeSite });
  const [d, setD] = useState<Site | null>(null);
  useEffect(() => setD(depotQ.data ?? null), [depotQ.data]);

  const enregistrer = async () => {
    if (!d) return;
    try {
      await api(d['@id'], {
        method: 'PATCH',
        body: { name: d.name, city: d.city, phone: d.phone, address: d.address, crateDeposit: d.crateDeposit, returnDelayDays: d.returnDelayDays, shiftHours: d.shiftHours, alertPreferences: d.alertPreferences },
      });
      toast('Paramètres enregistrés.');
      await qc.invalidateQueries({ queryKey: ['site'] });
      await qc.invalidateQueries({ queryKey: ['me'] });
    } catch (e) {
      toast(messageErreur(e));
    }
  };

  return (
    <>
      <Head titre="Paramètres du site" sousTitre={[me?.activeSite?.name, me?.activeCompany?.name].filter(Boolean).join(' · ')} actions={onglet !== 'prix' ? <AsyncButton type="button" className="btn pri" disabled={!online || lectureSeule || !d} onClick={() => enregistrer()}>Enregistrer</AsyncButton> : null} />
      {!online ? <div className="banner-info">Modification des paramètres possible uniquement en ligne.</div> : null}
      <Tabs value={onglet} onChange={setOnglet} items={[['site', 'Site & consigne'], ['prix', 'Catalogue & prix'], ['alerts', 'Alertes WhatsApp']]} />
      {onglet === 'prix' ? <CatalogueEtPrix /> : !d ? null : onglet === 'site' ? (
        <div className="g2">
          <section className="card form">
            <h2>Informations du site</h2>
            <Champ label="Nom"><input className="input" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} /></Champ>
            <div className="g2">
              <Champ label="Ville"><input className="input" value={d.city ?? ''} onChange={(e) => setD({ ...d, city: e.target.value })} /></Champ>
              <Champ label="Téléphone"><input className="input" value={d.phone ?? ''} onChange={(e) => setD({ ...d, phone: e.target.value })} /></Champ>
              <Champ label="Adresse" plein><input className="input" value={d.address ?? ''} onChange={(e) => setD({ ...d, address: e.target.value })} /></Champ>
            </div>
          </section>
          <section className="card form">
            <h2>Consigne et équipes</h2>
            <Champ label="Consigne d'un casier (FCFA)"><input className="input" type="number" min={0} value={d.crateDeposit} onChange={(e) => setD({ ...d, crateDeposit: parseInt(e.target.value, 10) || 0 })} /></Champ>
            <Champ label="Délai de retour des emballages (jours)"><input className="input" type="number" min={1} value={d.returnDelayDays} onChange={(e) => setD({ ...d, returnDelayDays: parseInt(e.target.value, 10) || 1 })} /></Champ>
            {Object.entries(d.shiftHours).map(([shift, plage]) => (
              <Champ key={shift} label={`Horaires équipe ${shift}`}><input className="input" value={plage} placeholder="07:00-19:00" onChange={(e) => setD({ ...d, shiftHours: { ...d.shiftHours, [shift]: e.target.value } })} /></Champ>
            ))}
          </section>
        </div>
      ) : (
        <div className="split">
          <section className="card">
            <h2>Alertes envoyées au propriétaire</h2>
            <p className="sub">Messages WhatsApp automatiques quand un événement se produit au dépôt.</p>
            <div className="opts">
              {ALERTES.map(([k, titre, detail]) => (
                <label key={k} className="opt">
                  <input type="checkbox" checked={d.alertPreferences.types.includes(k)}
                    onChange={(e) => setD({ ...d, alertPreferences: { ...d.alertPreferences, types: e.target.checked ? [...d.alertPreferences.types, k] : d.alertPreferences.types.filter((t) => t !== k) } })} />
                  <span><b>{titre}</b><small>{detail}</small></span>
                </label>
              ))}
            </div>
          </section>
          <section className="card form">
            <h2>Destinataires</h2>
            <p className="sub">Numéros WhatsApp qui reçoivent les alertes et les rapports.</p>
            {[0, 1, 2].map((i) => (
              <Champ key={i} label={i === 0 ? 'Propriétaire' : i === 1 ? 'Gérant' : 'Autre'}>
                <input className="input" value={d.alertPreferences.recipients[i] ?? ''} placeholder="+229 01 97 00 00 00"
                  onChange={(e) => {
                    const dest = [...d.alertPreferences.recipients];
                    dest[i] = e.target.value.replace(/\s/g, '');
                    setD({ ...d, alertPreferences: { ...d.alertPreferences, recipients: dest.filter((x, j) => x || j < i) } });
                  }} />
              </Champ>
            ))}
            <Champ label="Heure d'envoi du rapport journalier"><input className="input" type="time" value={d.alertPreferences.reportTime} onChange={(e) => setD({ ...d, alertPreferences: { ...d.alertPreferences, reportTime: e.target.value } })} /></Champ>
            <div className="alert"><div><b>Aperçu du message</b><span>« {d.name} · Écart d'inventaire de 3 casiers sur Castel 65 cl (équipe soir). Valeur : 19 350 FCFA. »</span></div></div>
          </section>
        </div>
      )}
    </>
  );
}

function CatalogueEtPrix() {
  const { lectureSeule } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ['produits-gestion'], queryFn: () => api<Hydra<Product>>('/api/products', { query: { itemsPerPage: 200 } }) });
  const [prix, setPrix] = useState<Product | null>(null);
  const [nouveau, setNouveau] = useState(false);
  const recharger = async () => {
    await qc.invalidateQueries({ queryKey: ['produits-gestion'] });
    void rafraichirReferentiel(['produits']);
  };
  return (
    <section className="card">
      <div className="card-h"><div><h2>Catalogue et prix</h2><p className="sub">Un changement de prix crée une nouvelle ligne d'historique (les tickets passés gardent leur prix).</p></div>
        <button type="button" className="btn sm" disabled={lectureSeule} onClick={() => setNouveau(true)}>Nouveau produit</button></div>
      <div className="tbl-wrap">
        <table>
          <thead><tr><th>Produit</th><th>Catégorie</th><th className="num">Prix d'achat</th><th className="num">Prix de vente</th><th className="num">Marge</th><th /></tr></thead>
          <tbody>
            {(data?.member ?? []).map((p) => (
              <tr key={p.id}>
                <td><b>{p.name}</b> <span className="muted">{p.format}</span>{p.shared ? <span className="muted"> · catalogue commun</span> : null}</td>
                <td>{CATEGORIES[p.category]}</td>
                <td className="num">{fcfa(p.purchasePrice)}</td>
                <td className="num"><b>{fcfa(p.salePrice)}</b></td>
                <td className="num">{fcfa((p.salePrice ?? 0) - (p.purchasePrice ?? 0))}</td>
                <td><button type="button" className="btn sm" disabled={lectureSeule} onClick={() => setPrix(p)}>Changer le prix</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {prix ? <ChangerPrix product={prix} onClose={() => setPrix(null)} onDone={recharger} /> : null}
      {nouveau ? <NouveauProduit onClose={() => setNouveau(false)} onDone={recharger} toast={toast} /> : null}
    </section>
  );
}

function ChangerPrix({ product, onClose, onDone }: { product: Product; onClose: () => void; onDone: () => Promise<void> }) {
  const toast = useToast();
  const [achat, setAchat] = useState(product.purchasePrice ?? 0);
  const [sale, setVente] = useState(product.salePrice ?? 0);
  const ok = async () => {
    try {
      await api('/api/product_prices', { method: 'POST', body: { product: product['@id'], purchasePrice: achat, salePrice: sale } });
      toast(`Nouveau prix de ${product.name} : ${fcfa(sale)}.`);
      await onDone();
      onClose();
    } catch (e) {
      toast(messageErreur(e));
    }
  };
  return (
    <Modal titre={`Prix — ${product.name}`} onClose={onClose} footer={<AsyncButton type="button" className="btn pri" disabled={sale <= 0} onClick={() => ok()}>Enregistrer</AsyncButton>}>
      <div className="g2">
        <Champ label="Prix d'achat (casier)"><input className="input" type="number" min={0} value={achat} onChange={(e) => setAchat(parseInt(e.target.value, 10) || 0)} /></Champ>
        <Champ label="Prix de vente (casier)"><input className="input" type="number" min={1} value={sale} onChange={(e) => setVente(parseInt(e.target.value, 10) || 0)} /></Champ>
      </div>
    </Modal>
  );
}

function NouveauProduit({ onClose, onDone, toast }: { onClose: () => void; onDone: () => Promise<void>; toast: (m: string) => void }) {
  const [f, setF] = useState({ name: '', format: '', category: 'beer', unitsPerCrate: 12, deposit: true, abbreviation: '', color: '#E3F3EC', textColor: '#0F7B5F', purchasePrice: 0, salePrice: 0 });
  const [erreurs, setErreurs] = useState<Record<string, string>>({});
  const ok = async () => {
    try {
      const { purchasePrice, salePrice, ...product } = f;
      const p = await api<Product>('/api/products', { method: 'POST', body: product });
      if (salePrice > 0) await api('/api/product_prices', { method: 'POST', body: { product: p['@id'], purchasePrice, salePrice } });
      toast(`Produit ${p.name} créé.`);
      await onDone();
      onClose();
    } catch (e) {
      if (e instanceof ApiError && e.violations.length) setErreurs(e.fieldErrors());
      else toast(messageErreur(e));
    }
  };
  return (
    <Modal titre="Nouveau produit" onClose={onClose} footer={<AsyncButton type="button" className="btn pri" onClick={() => ok()}>Créer</AsyncButton>}>
      <div className="form">
        <div className="g2">
          <Champ label="Nom" erreur={erreurs.name}><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Champ>
          <Champ label="Format"><input className="input" placeholder="65 cl · casier 12" value={f.format} onChange={(e) => setF({ ...f, format: e.target.value })} /></Champ>
          <Champ label="Catégorie"><select className="input" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Champ>
          <Champ label="Unités par casier"><input className="input" type="number" min={1} value={f.unitsPerCrate} onChange={(e) => setF({ ...f, unitsPerCrate: parseInt(e.target.value, 10) || 1 })} /></Champ>
          <Champ label="Abréviation (pastille)"><input className="input" maxLength={4} value={f.abbreviation} onChange={(e) => setF({ ...f, abbreviation: e.target.value.toUpperCase() })} /></Champ>
          <Champ label="Consigné"><select className="input" value={f.deposit ? '1' : '0'} onChange={(e) => setF({ ...f, deposit: e.target.value === '1' })}><option value="1">Oui (casier consigné)</option><option value="0">Non (pack perdu)</option></select></Champ>
          <Champ label="Prix d'achat"><input className="input" type="number" min={0} value={f.purchasePrice} onChange={(e) => setF({ ...f, purchasePrice: parseInt(e.target.value, 10) || 0 })} /></Champ>
          <Champ label="Prix de vente"><input className="input" type="number" min={0} value={f.salePrice} onChange={(e) => setF({ ...f, salePrice: parseInt(e.target.value, 10) || 0 })} /></Champ>
        </div>
      </div>
    </Modal>
  );
}
