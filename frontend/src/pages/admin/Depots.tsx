import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '@/api/http';
import { ApiError, messageErreur } from '@/api/errors';
import type { Company, Hydra, Subscription } from '@/api/types';
import { CODE_PROVISOIRE } from '@/auth/code';
import { AsyncButton } from '@/components/AsyncButton';
import { DataTable } from '@/components/DataTable';
import { MenuActions } from '@/components/MenuActions';
import { useToast } from '@/components/Toast';
import { Badge, Champ, ConfirmDialog, Head, Modal } from '@/components/ui';
import { usePays } from '@/api/pays';
import { TelephoneInput } from '@/components/TelephoneInput';
import { date } from '@/lib/format';
import { afficherTelephone, drapeau } from '@/lib/telephone';
import { Icon } from '@/theme/icons';
import { abonnementDe, EditerAbonnement } from './Abonnements';

export const COMPAGNIES = '/api/admin/companies';
export const SITES = '/api/admin/sites';

/** Rafraîchit toutes les listes de compagnies, sites et abonnements du Super-admin. */
export function useRafraichirAdmin() {
  const qc = useQueryClient();
  return async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['table', COMPAGNIES] }),
      qc.invalidateQueries({ queryKey: ['admin-companies'] }),
      qc.invalidateQueries({ queryKey: ['admin-company'] }),
      qc.invalidateQueries({ queryKey: ['admin-sites-all'] }),
      qc.invalidateQueries({ queryKey: ['abonnements'] }),
    ]);
  };
}

/** Abonnement d'une compagnie (liste des abonnements, filtrée côté écran). */
export function useAbonnement(companyId: string | undefined) {
  const { data } = useQuery({ queryKey: ['abonnements'], queryFn: () => api<Hydra<Subscription>>('/api/admin/subscriptions', { query: { itemsPerPage: 500 } }) });
  // Comparaison sur l'identifiant : l'IRI de la compagnie peut différer selon la route (/api/companies, /api/admin/companies).
  return (data?.member ?? []).find((a) => !!companyId && abonnementDe(a, companyId)) ?? null;
}

/**
 * Super-admin : page d'arrivée, la liste des compagnies. Tout ce qui concerne
 * une compagnie part de sa ligne (menu « Actions » à droite) : ses sites, son
 * récapitulatif, son abonnement, l'ajout d'un site, la suspension. Un clic sur
 * la ligne ouvre la compagnie et ses sites.
 */
export function Depots() {
  const toast = useToast();
  const navigate = useNavigate();
  const rafraichir = useRafraichirAdmin();
  const [nouvelle, setNouvelle] = useState(false);
  const [ajoutSite, setAjoutSite] = useState<Company | null>(null);
  const [abonnementDe, setAbonnementDe] = useState<Company | null>(null);
  const [suspendre, setSuspendre] = useState<Company | null>(null);

  const basculer = async (c: Company) => {
    try {
      await api(`${COMPAGNIES}/${c.id}`, { method: 'PATCH', body: { status: c.status === 'active' ? 'suspended' : 'active' } });
      toast(c.status === 'active' ? `${c.name} suspendue.` : `${c.name} réactivée.`);
      await rafraichir();
    } catch (e) {
      toast(messageErreur(e));
    }
  };

  return (
    <>
      <Head
        titre="Compagnies"
        sousTitre="Chaque compagnie cliente : ouvrez-la pour voir ses sites, ou utilisez le menu Actions de sa ligne."
        actions={<button type="button" className="btn pri" onClick={() => setNouvelle(true)}><Icon name="plus" />Nouvelle compagnie</button>}
      />
      <section className="card">
        <DataTable<Company & { created: string }>
          path={COMPAGNIES}
          recherche="Rechercher une compagnie (nom, IFU, RCCM, email)"
          onClick={(c) => navigate(`/admin/compagnies/${c.id}`)}
          colonnes={[
            { titre: 'Compagnie', rendu: (c) => <b>{c.name}</b> },
            { titre: 'IFU', rendu: (c) => c.legalId ?? '—' },
            { titre: 'Téléphone', rendu: (c) => afficherTelephone(c.phone) },
            { titre: 'Devise', rendu: (c) => c.currency ?? '—' },
            { titre: 'Créée le', rendu: (c) => date(c.created) },
            { titre: 'Statut', rendu: (c) => (c.status === 'active' ? <Badge tone="t-green">Active</Badge> : <Badge tone="t-red">Suspendue</Badge>) },
            {
              titre: '',
              rendu: (c) => (
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <MenuActions actions={[
                    { label: 'Sites', onClick: () => navigate(`/admin/compagnies/${c.id}`) },
                    { label: 'Récapitulatif', onClick: () => navigate(`/admin/compagnies/${c.id}/recap`) },
                    { label: 'Abonnement', onClick: () => setAbonnementDe(c) },
                    { label: 'Ajouter un site', onClick: () => setAjoutSite(c) },
                    c.status === 'active'
                      ? { label: 'Suspendre la compagnie', danger: true, onClick: () => setSuspendre(c) }
                      : { label: 'Réactiver la compagnie', onClick: () => basculer(c) },
                  ]} />
                </div>
              ),
            },
          ]}
        />
      </section>
      {nouvelle ? <NouvelleCompagnie onClose={() => setNouvelle(false)} onDone={rafraichir} /> : null}
      {ajoutSite ? <NouveauSite company={ajoutSite} onClose={() => setAjoutSite(null)} onDone={rafraichir} /> : null}
      {abonnementDe ? <AbonnementDe company={abonnementDe} onClose={() => setAbonnementDe(null)} onDone={rafraichir} /> : null}
      {suspendre ? (
        <ConfirmDialog titre="Suspendre la compagnie" danger label="Suspendre"
          message={`${suspendre.name} et tous ses sites ne pourront plus travailler jusqu'à la réactivation.`}
          onClose={() => setSuspendre(null)} onConfirm={async () => { await basculer(suspendre); setSuspendre(null); }} />
      ) : null}
    </>
  );
}

/** Ouvre la fenêtre de l'abonnement d'une compagnie (une fois l'abonnement chargé). */
export function AbonnementDe({ company, onClose, onDone }: { company: Company; onClose: () => void; onDone: () => unknown }) {
  const abonnement = useAbonnement(company.id);
  if (!abonnement) {
    return <Modal titre={`Abonnement · ${company.name}`} onClose={onClose}><p className="muted">Chargement de l'abonnement…</p></Modal>;
  }
  return <EditerAbonnement abonnement={abonnement} onClose={onClose} onDone={onDone} />;
}

interface SiteSaisi {
  name: string;
  city: string;
  address: string;
  phone: string;
  crateDeposit: number;
  country: string;
}

function ChampsSite({ d, setD }: { d: SiteSaisi; setD: (d: SiteSaisi) => void }) {
  const country = usePays();
  return (
    <div className="g2">
      <Champ label="Nom du site"><input className="input" value={d.name} placeholder="Dépôt Fifadji" onChange={(e) => setD({ ...d, name: e.target.value })} /></Champ>
      <Champ label="Ville"><input className="input" value={d.city} onChange={(e) => setD({ ...d, city: e.target.value })} /></Champ>
      <Champ label="Adresse" plein><input className="input" value={d.address} onChange={(e) => setD({ ...d, address: e.target.value })} /></Champ>
      <Champ label="Pays du site">
        <select className="input" value={d.country} onChange={(e) => setD({ ...d, country: e.target.value })}>
          <option value="">Celui de la compagnie</option>
          {country.filter((x) => x['@id']).map((x) => <option key={x.iso} value={x['@id']}>{drapeau(x.iso)} {x.name}</option>)}
        </select>
      </Champ>
      <Champ label="Consigne d'un casier (FCFA)"><input className="input" type="number" min={0} value={d.crateDeposit} onChange={(e) => setD({ ...d, crateDeposit: parseInt(e.target.value, 10) || 0 })} /></Champ>
      <Champ label="Téléphone du site (facultatif)" plein><TelephoneInput value={d.phone} onChange={(phone) => setD({ ...d, phone })} /></Champ>
    </div>
  );
}

const SITE_VIDE: SiteSaisi = { name: '', city: '', address: '', phone: '', crateDeposit: 3600, country: '' };

/**
 * Nouvelle compagnie (modèle Nassina) : un seul formulaire, la compagnie et son
 * responsable. Le premier site (« Raison sociale - Quartier ») et le compte du
 * propriétaire (code provisoire 2508) sont créés en même temps par le serveur.
 */
function NouvelleCompagnie({ onClose, onDone }: { onClose: () => void; onDone: () => unknown }) {
  const toast = useToast();
  const country = usePays();
  const [f, setF] = useState({
    name: '', country: '', legalId: '', tradeRegister: '',
    city: '', district: '', address: '',
    firstName: '', lastName: '', phone: '', email: '',
  });
  const [erreur, setErreur] = useState<string | null>(null);
  const lieu = f.district.trim() || f.city.trim();
  const nomSite = f.name.trim() ? `${f.name.trim()}${lieu ? ` - ${lieu}` : ''}` : '—';

  const ok = async () => {
    setErreur(null);
    try {
      await api(COMPAGNIES, {
        method: 'POST',
        body: {
          name: f.name.trim(),
          legalId: f.legalId || null,
          tradeRegister: f.tradeRegister || null,
          email: f.email || null,
          phone: f.phone || null,
          country: f.country || null,
          site: { city: f.city || null, district: f.district || null, address: f.address || null },
          owner: { firstName: f.firstName || null, name: f.lastName, phone: f.phone || null, email: f.email || null },
        },
      });
      toast(`Compagnie ${f.name} créée avec le site « ${nomSite} ». Le responsable se connecte avec le code ${CODE_PROVISOIRE} et choisira le sien.`);
      await onDone();
      onClose();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : 'Erreur.');
    }
  };

  return (
    <Modal titre="Nouvelle compagnie" large onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Annuler</button><AsyncButton type="button" className="btn pri" disabled={!f.name.trim() || !f.lastName.trim() || !f.phone} onClick={() => ok()}>Créer la compagnie</AsyncButton></>}>
      <div className="form">
        <h3 className="form-sec" style={{ borderTop: 0, paddingTop: 0, marginTop: 0 }}>Compagnie</h3>
        <div className="g2">
          <Champ label="Raison sociale"><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Champ>
          <Champ label="Pays">
            <select className="input" value={f.country} onChange={(e) => setF({ ...f, country: e.target.value })}>
              <option value="">Selon le téléphone du responsable</option>
              {country.filter((x) => x['@id']).map((x) => <option key={x.iso} value={x['@id']}>{drapeau(x.iso)} {x.name}</option>)}
            </select>
          </Champ>
          <Champ label="Ville"><input className="input" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} /></Champ>
          <Champ label="Quartier"><input className="input" value={f.district} onChange={(e) => setF({ ...f, district: e.target.value })} /></Champ>
          <Champ label="Adresse" plein><input className="input" value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Champ>
          <Champ label="IFU (facultatif)"><input className="input" value={f.legalId} onChange={(e) => setF({ ...f, legalId: e.target.value })} /></Champ>
          <Champ label="RCCM (facultatif)"><input className="input" value={f.tradeRegister} onChange={(e) => setF({ ...f, tradeRegister: e.target.value })} /></Champ>
        </div>
        <h3 className="form-sec">Responsable (propriétaire)</h3>
        <div className="g2">
          <Champ label="Prénom"><input className="input" value={f.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} /></Champ>
          <Champ label="Nom"><input className="input" value={f.lastName} onChange={(e) => setF({ ...f, lastName: e.target.value })} /></Champ>
          <Champ label="Téléphone (identifiant de connexion)" plein><TelephoneInput value={f.phone} onChange={(phone) => setF({ ...f, phone })} /></Champ>
          <Champ label="Email (facultatif)" plein><input className="input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Champ>
        </div>
        <div className="card" style={{ background: '#F6FAF8', boxShadow: 'none', padding: 12 }}>
          <b>Créé en même temps</b>
          <ul className="muted" style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 13 }}>
            <li>le premier site : <b>{nomSite}</b> (même ville, adresse et téléphone ; renommable ensuite) ;</li>
            <li>le compte du propriétaire, avec le code provisoire <b>{CODE_PROVISOIRE}</b> envoyé par WhatsApp : il choisira le sien à la première connexion ;</li>
            <li>l'abonnement d'essai.</li>
          </ul>
        </div>
        {erreur ? <p className="err" role="alert">{erreur}</p> : null}
      </div>
    </Modal>
  );
}

export function NouveauSite({ company, onClose, onDone }: { company: Company; onClose: () => void; onDone: () => unknown }) {
  const toast = useToast();
  const [d, setD] = useState<SiteSaisi>(SITE_VIDE);
  const [erreur, setErreur] = useState<string | null>(null);
  const ok = async () => {
    setErreur(null);
    try {
      await api(SITES, {
        method: 'POST',
        body: { company: company['@id'], name: d.name, city: d.city || null, address: d.address || null, phone: d.phone || null, crateDeposit: d.crateDeposit, country: d.country || null },
      });
      toast(`Site ${d.name} ajouté à ${company.name}.`);
      await onDone();
      onClose();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : 'Erreur.');
    }
  };
  return (
    <Modal titre={`Nouveau site · ${company.name}`} large onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Annuler</button><AsyncButton type="button" className="btn pri" disabled={!d.name} onClick={() => ok()}>Ajouter</AsyncButton></>}>
      <div className="form">
        <ChampsSite d={d} setD={setD} />
        <p className="muted" style={{ fontSize: 12, margin: 0 }}>Le propriétaire et le directeur y ont accès aussitôt. Le nombre de sites est limité par l'abonnement de la compagnie.</p>
        {erreur ? <p className="err" role="alert">{erreur}</p> : null}
      </div>
    </Modal>
  );
}
