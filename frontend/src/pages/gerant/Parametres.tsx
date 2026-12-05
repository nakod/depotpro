import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { api } from '@/api/http';
import { messageErreur } from '@/api/errors';
import type { Categorie, Hydra, Site, SiteProduct } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { useToast } from '@/components/Toast';
import { NewProductDrawer } from '@/components/NewProductDrawer';
import { Champ, Head, Modal, Tabs } from '@/components/ui';
import { fcfa } from '@/lib/format';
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
  const online = useOnline();
  const toast = useToast();
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ['produits-gestion'], queryFn: () => api<Hydra<SiteProduct>>('/api/site_products', { query: { itemsPerPage: 200 } }) });
  const { data: categories } = useQuery({ queryKey: ['categories-gestion'], queryFn: () => api<Hydra<Categorie>>('/api/categories', { query: { itemsPerPage: 200, active: true } }) });
  const [prix, setPrix] = useState<SiteProduct | null>(null);
  const [nouveau, setNouveau] = useState(false);
  const recharger = async () => {
    await qc.invalidateQueries({ queryKey: ['produits-gestion'] });
    await qc.invalidateQueries({ queryKey: ['categories-gestion'] });
    void rafraichirReferentiel(['produits', 'categories']);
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
                <td><b>{p.name}</b> <span className="muted">{p.format}</span></td>
                <td>{p.categoryLabel}</td>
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
      <NewProductDrawer
        open={nouveau}
        onClose={() => setNouveau(false)}
        categories={(categories?.member ?? []).filter((c) => c.active).map((c) => ({ id: c.id, label: c.label }))}
        enLigne={online}
        onCreer={async (p) => {
          await api('/api/site_products', { method: 'POST', body: {
            newProduct: { name: p.name, format: p.format, category: p.categoryId ? `/api/categories/${p.categoryId}` : null, newCategory: p.newCategory, deposit: p.deposit },
            salePrice: p.salePrice,
            purchasePrice: p.purchasePrice,
          } });
          toast(`Produit ${p.name} ajouté au catalogue du site.`);
          await recharger();
        }}
      />
    </section>
  );
}

function ChangerPrix({ product, onClose, onDone }: { product: SiteProduct; onClose: () => void; onDone: () => Promise<void> }) {
  const toast = useToast();
  const [achat, setAchat] = useState(product.purchasePrice ?? 0);
  const [sale, setVente] = useState(product.salePrice ?? 0);
  const ok = async () => {
    try {
      await api(product['@id'], { method: 'PATCH', body: { purchasePrice: achat, salePrice: sale, version: product.version } });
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
