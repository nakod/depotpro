import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/api/http';
import { messageErreur } from '@/api/errors';
import type { Hydra, Mouvement, Stock } from '@/api/types';
import { DataTable } from '@/components/DataTable';
import { useToast } from '@/components/Toast';
import { Badge, Chargement, Head, Kpi, Recherche, StatutStock, Tabs } from '@/components/ui';
import { dateHeure, fcfa, nb, signe } from '@/lib/format';
import { AsyncButton } from '@/components/AsyncButton';

const TYPES: Record<string, [string, 't-green' | 't-blue' | 't-red' | 't-amber']> = {
  receipt: ['Entrée', 't-green'],
  sale: ['Sortie', 't-blue'],
  breakage: ['Casse', 't-red'],
  stockCount: ['Inventaire', 't-amber'],
  customer_return: ['Retour client', 't-green'],
  cancellation: ['Annulation', 't-amber'],
  opening: ['Initial', 't-blue'],
  supplier_return: ['Retour fournisseur', 't-blue'],
};

/** Stocks & emballages (maquette stocks.html) : pleins, vides, mouvements, seuils. */
export function Stocks() {
  const toast = useToast();
  const qc = useQueryClient();
  const [onglet, setOnglet] = useState<'plein' | 'emptyCrates' | 'mvts'>('plein');
  const [q, setQ] = useState('');
  const { data, isPending } = useQuery({ queryKey: ['stocks'], queryFn: () => api<Hydra<Stock>>('/api/site_products') });
  const stocks = (data?.member ?? []).filter((s) => (s.productName ?? s.name).toLowerCase().includes(q.toLowerCase()));
  const tot = (data?.member ?? []).reduce((a, s) => ({ pl: a.pl + (s.fullCrates ?? 0), vi: a.vi + (s.emptyCrates ?? 0), val: a.val + (s.purchaseValue ?? 0), bas: a.bas + (s.status && s.status !== 'ok' ? 1 : 0) }), { pl: 0, vi: 0, val: 0, bas: 0 });

  const threshold = async (s: Stock) => {
    const v = window.prompt(`Seuil d'alerte pour ${s.productName ?? s.name} (casiers)`, String(s.alertThreshold ?? 0));
    if (v === null) return;
    try {
      await api(s['@id'], { method: 'PATCH', body: { alertThreshold: Math.max(0, parseInt(v, 10) || 0) } });
      toast('Seuil mis à jour.');
      await qc.invalidateQueries({ queryKey: ['stocks'] });
    } catch (e) {
      toast(messageErreur(e));
    }
  };

  return (
    <>
      <Head titre="Stocks & emballages" sousTitre="Stock plein et stock de vides, mouvements du journal" />
      <div className="g4">
        <Kpi label="Casiers pleins" icon="crate" value={nb(tot.pl)} />
        <Kpi label="Casiers vides" icon="box" tone="t-amber" value={nb(tot.vi)} />
        <Kpi label="Valeur du stock (achat)" icon="wallet" tone="t-blue" value={fcfa(tot.val)} />
        <Kpi label="Produits sous le seuil" icon="alert" tone="t-red" value={tot.bas} />
      </div>
      <section className="card">
        <div className="toolbar">
          <Tabs value={onglet} onChange={setOnglet} items={[['plein', 'Stock plein'], ['emptyCrates', 'Emballages vides'], ['mvts', 'Mouvements']]} />
          {onglet !== 'mvts' ? <Recherche value={q} onChange={setQ} placeholder="Rechercher un produit" /> : null}
        </div>
        {onglet === 'mvts' ? (
          <DataTable<Mouvement>
            path="/api/stock_movements"
            colonnes={[
              { titre: 'Date', rendu: (m) => dateHeure(m.occurredAt) },
              { titre: 'Type', rendu: (m) => <Badge tone={TYPES[m.type]?.[1] ?? 't-blue'}>{TYPES[m.type]?.[0] ?? m.type}</Badge> },
              { titre: 'Libellé', rendu: (m) => m.label },
              { titre: 'Produit', rendu: (m) => m.productName },
              { titre: 'Pleins', num: true, rendu: (m) => <b>{signe(m.deltaFull)}</b> },
              { titre: 'Vides', num: true, rendu: (m) => signe(m.deltaEmpty) },
              { titre: 'Par', rendu: (m) => m.userName ?? 'Système' },
            ]}
          />
        ) : isPending ? (
          <Chargement />
        ) : (
          <div className="tbl-wrap">
            <table>
              <thead>
                {onglet === 'plein' ? (
                  <tr><th>Produit</th><th className="num">Pleins</th><th className="num">Seuil</th><th className="num">Prix de vente</th><th className="num">Valeur (achat)</th><th>Statut</th><th /></tr>
                ) : (
                  <tr><th>Produit</th><th className="num">Vides au dépôt</th><th className="num">Pleins</th></tr>
                )}
              </thead>
              <tbody>
                {stocks.map((s) =>
                  onglet === 'plein' ? (
                    <tr key={s.id}>
                      <td><b>{s.productName ?? s.name}</b></td>
                      <td className="num"><b>{nb(s.fullCrates ?? 0)}</b></td>
                      <td className="num">{s.alertThreshold ?? 0}</td>
                      <td className="num">{fcfa(s.salePrice)}</td>
                      <td className="num">{fcfa(s.purchaseValue)}</td>
                      <td><StatutStock status={s.status ?? 'ok'} /></td>
                      <td><AsyncButton type="button" className="btn sm" onClick={() => threshold(s)}>Seuil</AsyncButton></td>
                    </tr>
                  ) : (
                    <tr key={s.id}><td><b>{s.productName}</b></td><td className="num"><b>{nb(s.emptyCrates)}</b></td><td className="num">{nb(s.fullCrates)}</td></tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
