import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { api } from '@/api/http';
import type { TableauDeBord } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { Barres, Carte, millions, Montant } from '@/components/Barres';
import { Chargement, Erreur, Head } from '@/components/ui';
import { fcfa, MODES_PAIEMENT, nb } from '@/lib/format';
import { Icon, type IconName } from '@/theme/icons';

/**
 * Accueil du gérant (maquette accueil.html, lot 9) : « Bonjour {prénom} »,
 * 4 cartes cliquables, « À traiter » (achats et inventaires à valider, stocks
 * bas, clients au-delà du plafond), ventes des 7 derniers jours, 5 dernières ventes.
 */
export type ATraiter = { icone: IconName; ton: string; titre: string; texte: string; lien: string };

const JOURS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

export function aTraiter(t: TableauDeBord['toHandle'], base = '/gerant'): ATraiter[] {
  const l: ATraiter[] = [];
  if (t.receiptsToValidate) l.push({ icone: 'truck', ton: 't-blue', titre: `${t.receiptsToValidate} achat(s) à valider`, texte: 'Comptés par le magasinier, le stock bougera à la validation.', lien: `${base}/achats` });
  if (t.stockCountsToValidate) l.push({ icone: 'scale', ton: 't-amber', titre: `${t.stockCountsToValidate} inventaire(s) à valider`, texte: 'Écarts à expliquer avant de mettre le stock à jour.', lien: `${base}/inventaire` });
  t.lowStock.forEach((p) => l.push({ icone: 'alert', ton: 't-red', titre: `${p.product}${p.format ? ` ${p.format.split(' · ')[0]}` : ''} : ${p.fullCrates <= 0 ? 'rupture' : 'stock bas'}`, texte: `${nb(p.fullCrates)} casiers pour un seuil de ${p.threshold}.`, lien: `${base}/produits?f=${p.fullCrates <= 0 ? 'rupture' : 'bas'}` }));
  t.customersOverLimit.forEach((c) => l.push({ icone: 'users', ton: 't-amber', titre: `${c.name} : plafond dépassé`, texte: `Doit ${fcfa(c.balance)} pour un plafond de ${fcfa(c.creditLimit)}.`, lien: `${base}/clients` }));
  return l;
}

export function sept(jours: TableauDeBord['last7Days']): [string, number][] {
  return jours.map((j, i) => [i === jours.length - 1 ? 'Auj.' : JOURS[new Date(`${j.date}T12:00:00`).getDay()], j.revenue]);
}

export function Accueil() {
  const { me } = useAuth();
  const { data, isPending, error } = useQuery({ queryKey: ['accueil', me?.activeSite?.id], queryFn: () => api<TableauDeBord>('/api/dashboard'), refetchInterval: 60_000 });
  const prenom = me?.firstName ?? me?.fullName?.split(' ')[0] ?? '';
  const date = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const todo = data ? aTraiter(data.toHandle) : [];

  return (
    <>
      <Head titre={`Bonjour ${prenom}`} sousTitre={`${me?.activeSite?.name ?? ''} · ${date}`} actions={<>
        <Link className="btn big" to="/gerant/achats/nouveau"><Icon name="truck" />Nouvel achat</Link>
        <Link className="btn pri big" to="/gerant/ventes/nouvelle"><Icon name="plus" />Nouvelle vente</Link>
      </>} />
      {isPending ? <Chargement /> : error ? <Erreur erreur={error} /> : data ? (
        <>
          <div className="kpis">
            <Carte label="Ventes du jour" icon="cart" tone="t-green" value={<Montant v={data.todaySales.revenue} />} note={`${data.todaySales.saleCount} ventes · ${nb(data.todaySales.crates)} casiers`} to="/gerant/ventes" />
            <Carte label="Casiers pleins" icon="crate" tone="t-blue" value={nb(data.totalFullCrates)} note={`Valeur d’achat : ${fcfa(data.stockValue)}`} to="/gerant/produits" />
            <Carte label="Les clients doivent" icon="users" tone="t-amber" value={<Montant v={data.receivables} />} note={`${data.customersOverLimit} client(s) au-delà du plafond`} to="/gerant/clients" />
            <Carte label="Vous devez aux fournisseurs" icon="factory" tone="t-red" value={<Montant v={Math.max(0, data.supplierDebt)} />} note="À régler à la prochaine livraison" to="/gerant/achats" />
          </div>
          <div className="split">
            <section className="card">
              <h2>À traiter</h2><p className="sub">Ce qui attend une décision de votre part</p>
              <div className="alerts">
                {todo.length ? todo.map((t) => (
                  <Link key={t.titre} className="alert-i" to={t.lien}>
                    <span className={`kpi-i ${t.ton}`}><Icon name={t.icone} /></span>
                    <span><b>{t.titre}</b><span>{t.texte}</span></span>
                    <Icon name="chev" />
                  </Link>
                )) : <p className="nores">Rien à traiter pour le moment.</p>}
              </div>
            </section>
            <section className="card">
              <h2>Ventes des 7 derniers jours</h2><p className="sub">Chiffre d’affaires par jour, en millions de FCFA</p>
              <Barres donnees={sept(data.last7Days)} format={(n) => millions(n)} />
            </section>
          </div>
          <section className="card">
            <div className="card-h"><div><h2>Dernières ventes</h2><p className="sub">Toutes les caisses du site</p></div><Link className="btn sm" to="/gerant/ventes">Toutes les ventes</Link></div>
            <div className="tbl-wrap">
              <table>
                <thead><tr><th>Ticket</th><th>Client</th><th>Paiement</th><th className="num">Montant</th></tr></thead>
                <tbody>
                  {data.latestSales.slice(0, 5).map((v) => (
                    <tr key={v.id}>
                      <td><span className="main-t">{v.number}</span><span className="sub-t">{v.time}{v.seller ? ` · ${v.seller}` : ''}</span></td>
                      <td>{v.customer}</td>
                      <td>{v.paymentMethod ? MODES_PAIEMENT[v.paymentMethod] ?? v.paymentMethod : '—'}</td>
                      <td className="num"><b>{fcfa(v.total)}</b></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {data.latestSales.length === 0 ? <p className="nores">Aucune vente pour le moment.</p> : null}
            </div>
          </section>
        </>
      ) : null}
    </>
  );
}
