import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/theme/icons';
import { AmountInput } from './AmountInput';
import { Drawer } from './Drawer';

export interface NouvelleCategorie {
  id: string;
  label: string;
}

export interface NouveauProduit {
  name: string;
  format: string;
  categoryId: string | null;
  newCategory: string | null;
  purchasePrice: number;
  salePrice: number;
  deposit: boolean;
}

/**
 * Panneau « Nouveau produit » (points 10 et 18) : les champs directement, sans
 * choix dans la liste commune. Erreurs dans le panneau, une à la fois ; le
 * serveur vérifie les doublons et rattache le produit existant. Hors ligne, la
 * création est refusée proprement.
 */
export function NewProductDrawer({
  open,
  onClose,
  categories,
  prefill = '',
  enLigne = true,
  onCreer,
}: {
  open: boolean;
  onClose: () => void;
  categories: NouvelleCategorie[];
  prefill?: string;
  enLigne?: boolean;
  onCreer: (produit: NouveauProduit) => Promise<unknown>;
}) {
  const [nom, setNom] = useState(prefill);
  const [format, setFormat] = useState('');
  const [categorie, setCategorie] = useState(categories[0]?.id ?? '');
  const [nouvelleCategorie, setNouvelleCategorie] = useState('');
  const [prixAchat, setPrixAchat] = useState('');
  const [prixVente, setPrixVente] = useState('');
  const [consigne, setConsigne] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const nomRef = useRef<HTMLInputElement>(null);
  const formatRef = useRef<HTMLInputElement>(null);

  // Uniquement à l'ouverture : un rendu du parent ne doit ni vider les champs
  // ni déplacer le focus pendant la saisie.
  useEffect(() => {
    if (!open) return undefined;
    setNom(prefill);
    setFormat('');
    setCategorie(categories[0]?.id ?? '');
    setNouvelleCategorie('');
    setPrixAchat('');
    setPrixVente('');
    setConsigne(true);
    setErreur(null);
    const minuteur = window.setTimeout(() => (prefill ? formatRef : nomRef).current?.focus(), 60);
    return () => window.clearTimeout(minuteur);
  }, [open]);

  useEffect(() => {
    if (open && !categorie && categories[0]) setCategorie(categories[0].id);
  }, [open, categories, categorie]);

  const modifie = () => setErreur(null);

  const creer = async () => {
    if (envoi) return;
    const raison =
      !nom.trim()
        ? 'Le nom est obligatoire.'
        : !format.trim()
          ? 'Le format est obligatoire.'
          : categorie === '__nouvelle' && !nouvelleCategorie.trim()
            ? 'Donnez un nom à la nouvelle catégorie.'
            : !prixAchat || !prixVente
              ? 'Les deux prix sont obligatoires.'
              : null;
    if (raison) {
      setErreur(raison);
      return;
    }
    setEnvoi(true);
    try {
      await onCreer({
        name: nom.trim(),
        format: format.trim(),
        categoryId: categorie === '__nouvelle' ? null : categorie || null,
        newCategory: categorie === '__nouvelle' ? nouvelleCategorie.trim() : null,
        purchasePrice: parseInt(prixAchat, 10) || 0,
        salePrice: parseInt(prixVente, 10) || 0,
        deposit: consigne,
      });
      onClose();
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Création impossible.');
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <Drawer
      titre="Nouveau produit"
      open={open}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>
            Annuler
          </button>
          <button type="button" className="btn pri" disabled={!enLigne || envoi} onClick={creer}>
            <Icon name="check" />
            Créer et ajouter
          </button>
        </>
      }
    >
      {!enLigne ? <div className="banner warn"><Icon name="alert" /><span>Connectez-vous pour ajouter un produit.</span></div> : null}
      {erreur ? (
        <div className="banner err" role="alert">
          <Icon name="alert" />
          <span>{erreur}</span>
        </div>
      ) : null}
      <div className="field">
        <label htmlFor="np-nom">Nom *</label>
        <input ref={nomRef} id="np-nom" className="input" placeholder="Ex. Flag" value={nom} onChange={(e) => { setNom(e.target.value); modifie(); }} />
      </div>
      <div className="field">
        <label htmlFor="np-format">Format *</label>
        <input ref={formatRef} id="np-format" className="input" placeholder="Ex. 65 cl · casier 12" value={format} onChange={(e) => { setFormat(e.target.value); modifie(); }} />
      </div>
      <div className="field">
        <label htmlFor="np-cat">Catégorie</label>
        <select id="np-cat" className="input" value={categorie} onChange={(e) => { setCategorie(e.target.value); modifie(); }}>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
          <option value="__nouvelle">+ Nouvelle catégorie…</option>
        </select>
        {categorie === '__nouvelle' ? (
          <input className="input" style={{ marginTop: 6 }} aria-label="Nom de la nouvelle catégorie" placeholder="Nom de la nouvelle catégorie" value={nouvelleCategorie} onChange={(e) => { setNouvelleCategorie(e.target.value); modifie(); }} />
        ) : null}
      </div>
      <div className="grid2">
        <div className="field">
          <label htmlFor="np-pa">Prix d'achat *</label>
          <AmountInput id="np-pa" label="Prix d'achat" value={prixAchat} onChange={(v) => { setPrixAchat(v); modifie(); }} />
        </div>
        <div className="field">
          <label htmlFor="np-pv">Prix de vente *</label>
          <AmountInput id="np-pv" label="Prix de vente" value={prixVente} onChange={(v) => { setPrixVente(v); modifie(); }} />
        </div>
      </div>
      <label className="chk">
        <input type="checkbox" checked={consigne} onChange={(e) => setConsigne(e.target.checked)} />
        <span>Casier consigné</span>
      </label>
    </Drawer>
  );
}
