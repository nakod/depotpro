import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type ChangeEvent } from 'react';
import { api } from '@/api/http';
import { messageErreur } from '@/api/errors';
import type { Company } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { useToast } from '@/components/Toast';
import { Badge, Champ, Chargement, Erreur, Head } from '@/components/ui';
import { useOnline } from '@/offline/useOnline';
import { AsyncButton } from '@/components/AsyncButton';

/**
 * Propriétaire : coordonnées de la compagnie (raison sociale, IFU, RCCM,
 * contact), communes à tous ses sites. Le statut et l'abonnement restent gérés
 * par le Super-admin.
 */
export function Compagnie() {
  const { me, lectureSeule, sitesActifs } = useAuth();
  const toast = useToast();
  const online = useOnline();
  const qc = useQueryClient();
  const id = me?.activeCompany?.id;
  const q = useQuery({ queryKey: ['company', id], queryFn: () => api<Company>(`/api/companies/${id}`), enabled: !!id });
  const [c, setC] = useState<Company | null>(null);
  useEffect(() => setC(q.data ?? null), [q.data]);

  const enregistrer = async () => {
    if (!c) return;
    try {
      await api(`/api/companies/${c.id}`, {
        method: 'PATCH',
        body: { name: c.name, legalId: c.legalId, tradeRegister: c.tradeRegister, phone: c.phone, email: c.email, address: c.address, currency: c.currency },
      });
      toast('Compagnie enregistrée.');
      await qc.invalidateQueries({ queryKey: ['company'] });
      await qc.invalidateQueries({ queryKey: ['me'] });
    } catch (e) {
      toast(messageErreur(e));
    }
  };

  const champ = (k: 'name' | 'legalId' | 'tradeRegister' | 'phone' | 'email' | 'address' | 'currency') => ({
    className: 'input',
    value: c?.[k] ?? '',
    onChange: (e: ChangeEvent<HTMLInputElement>) => c && setC({ ...c, [k]: e.target.value || (k === 'name' ? '' : null) }),
  });

  return (
    <>
      <Head
        titre="Ma compagnie"
        sousTitre={`${sitesActifs.length} site${sitesActifs.length > 1 ? 's' : ''}`}
        actions={<AsyncButton type="button" className="btn pri" disabled={!online || lectureSeule || !c?.name} onClick={() => enregistrer()}>Enregistrer</AsyncButton>}
      />
      {!online ? <div className="banner-info">Modification possible uniquement en ligne.</div> : null}
      {q.isPending ? <Chargement /> : q.error ? <Erreur erreur={q.error} /> : c ? (
        <div className="g2">
          <section className="card form">
            <h2>Identité</h2>
            <Champ label="Raison sociale"><input {...champ('name')} /></Champ>
            <div className="g2">
              <Champ label="IFU"><input {...champ('legalId')} /></Champ>
              <Champ label="RCCM"><input {...champ('tradeRegister')} /></Champ>
              <Champ label="Devise"><input {...champ('currency')} maxLength={3} placeholder="XOF" /></Champ>
              <Champ label="Statut">
                <div>{c.status === 'active' ? <Badge tone="t-green">Active</Badge> : <Badge tone="t-red">Suspendue</Badge>}</div>
              </Champ>
            </div>
          </section>
          <section className="card form">
            <h2>Contact</h2>
            <Champ label="Téléphone"><input {...champ('phone')} /></Champ>
            <Champ label="Email"><input {...champ('email')} type="email" /></Champ>
            <Champ label="Adresse"><input {...champ('address')} /></Champ>
          </section>
          <section className="card">
            <h2>Sites</h2>
            <p className="sub">Pour ajouter un site, contactez l'équipe DépôtPro : le nombre de sites dépend de l'abonnement.</p>
            <div className="rows">
              {sitesActifs.map((s) => (
                <div className="row" key={s.id}><div><b>{s.name}</b><span>{s.city ?? ''}</span></div></div>
              ))}
            </div>
          </section>
        </div>
      ) : null}
    </>
  );
}
