import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/theme/icons';
import { AsyncButton } from './AsyncButton';
import { Combo } from './Combo';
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
  // Panneau « Nouvelle catégorie » ouvert par-dessus le produit : texte tapé, null = fermé.
  const [sousPanneau, setSousPanneau] = useState<string | null>(null);
  const [erreurCategorie, setErreurCategorie] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const nomRef = useRef<HTMLInputElement>(null);
  const formatRef = useRef<HTMLInputElement>(null);

  // Uniquement à l'ouverture : un rendu du parent ne doit ni vider les champs
  // ni déplacer le focus pendant la saisie.
  useEffect(() => {
    if (!open) return undefined;
    setNom(prefill);
    setFormat('');
    setCategorie('');
    setNouvelleCategorie('');
    setSousPanneau(null);
    setPrixAchat('');
    setPrixVente('');
    setConsigne(true);
    setErreur(null);
    const minuteur = window.setTimeout(() => (prefill ? formatRef : nomRef).current?.focus(), 60);
    return () => window.clearTimeout(minuteur);
  }, [open]);

  const modifie = () => setErreur(null);

  const creer = async () => {
    if (envoi) return;
    const raison =
      !nom.trim()
        ? 'Le nom est obligatoire.'
        : !format.trim()
          ? 'Le format est obligatoire.'
          : !categorie
            ? 'Choisissez la catégorie, ou ajoutez-la.'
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

  const choisie = categorie === '__nouvelle' ? nouvelleCategorie : categories.find((c) => c.id === categorie)?.label;

  // « Ajouter une catégorie » : on ne perd rien de ce qui est saisi ; Annuler ramène au produit.
  const creerCategorie = () => {
    const nomCategorie = (sousPanneau ?? '').trim();
    if (nomCategorie.length < 2) return setErreurCategorie('Le nom est obligatoire.');
    if (categories.some((c) => sansAccents(c.label) === sansAccents(nomCategorie))) return setErreurCategorie('Cette catégorie existe déjà : choisissez-la dans la liste.');
    setCategorie('__nouvelle');
    setNouvelleCategorie(nomCategorie);
    setSousPanneau(null);
    setErreur(null);
  };

  return (
    <>
    <Drawer
      titre="Nouveau produit"
      open={open && sousPanneau === null}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>
            Annuler
          </button>
          <AsyncButton type="button" className="btn pri" disabled={!enLigne} onClick={creer}>
            <Icon name="check" />
            Créer et ajouter
          </AsyncButton>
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
        <span className="lbl">Catégorie *</span>
        {categorie ? (
          <div className="picker">
            <div className="chosen">
              <span className="ini">{(choisie ?? '').slice(0, 2).toUpperCase()}</span>
              <span><b>{choisie}</b>{categorie === '__nouvelle' ? <span>Nouvelle catégorie, créée avec le produit</span> : null}</span>
            </div>
            <button type="button" className="btn" onClick={() => { setCategorie(''); setNouvelleCategorie(''); }}>
              <Icon name="x" />
              <span>Changer</span>
            </button>
          </div>
        ) : (
          <Combo<{ id: string; label: string }>
            label="Catégorie"
            placeholder="Rechercher une catégorie"
            min={1}
            tout
            items={categories}
            getLabel={(c) => c.label}
            onPick={(c) => { setCategorie(c.id); modifie(); }}
            onCreate={(texte) => { setErreurCategorie(null); setSousPanneau(texte); }}
            createLabel={(texte) => `Ajouter une catégorie « ${texte} »`}
          />
        )}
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
    <Drawer
      titre="Nouvelle catégorie"
      open={open && sousPanneau !== null}
      onClose={() => setSousPanneau(null)}
      footer={
        <>
          <button type="button" className="btn" onClick={() => setSousPanneau(null)}>
            Annuler
          </button>
          <button type="button" className="btn pri" onClick={creerCategorie}>
            <Icon name="check" />
            Créer
          </button>
        </>
      }
    >
      {erreurCategorie ? (
        <div className="banner err" role="alert">
          <Icon name="alert" />
          <span>{erreurCategorie}</span>
        </div>
      ) : null}
      <div className="field">
        <label htmlFor="nc-nom">Nom de la catégorie *</label>
        <input id="nc-nom" className="input" placeholder="Ex. Boissons chaudes" value={sousPanneau ?? ''} onChange={(e) => { setSousPanneau(e.target.value); setErreurCategorie(null); }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); creerCategorie(); } }} />
      </div>
    </Drawer>
    </>
  );
}

function sansAccents(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
}
