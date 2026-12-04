import bcrypt from 'bcryptjs';
import { api } from '@/api/http';
import { lire, ecrire } from '@/offline/db';
import { uuidv7 } from '@/lib/uuid';
import { numeroTicket } from '@/lib/calculs';

/**
 * Appareil : identifiant UUID généré à la première ouverture et gardé ;
 * préfixe de ticket reçu de l'API quand le gérant l'enregistre ; compteur de
 * tickets local (numéros uniques même hors ligne : C1-000231).
 */
const DEVICE = 'dp.device';
const COMPTEUR = 'dp.ticket.compteur';

export function identifiantAppareil(): string {
  let id = localStorage.getItem(DEVICE);
  if (!id) {
    id = uuidv7();
    localStorage.setItem(DEVICE, id);
  }
  return id;
}

/** Tire le prochain numéro de ticket de l'appareil (jamais en dessous du dernier connu du serveur). */
export function prochainTicket(prefixe: string, dernierServeur: number): string {
  const local = Number(localStorage.getItem(`${COMPTEUR}.${prefixe}`) ?? 0);
  const suivant = Math.max(local, dernierServeur) + 1;
  localStorage.setItem(`${COMPTEUR}.${prefixe}`, String(suivant));
  return numeroTicket(prefixe, suivant);
}

export interface UtilisateurAppareil {
  id: string;
  name: string;
  phone: string | null;
  role: string;
  roles: string[];
  pin: string | null;
  shift: string | null;
}

const UTILISATEURS = 'appareil:utilisateurs';

/** Télécharge en ligne les empreintes de code des utilisateurs de l'appareil. */
export async function telechargerUtilisateurs(): Promise<void> {
  const id = localStorage.getItem(DEVICE);
  if (!id || !navigator.onLine) return;
  try {
    const r = await api<{ users: UtilisateurAppareil[] }>(`/api/devices/${id}/users`);
    await ecrire(UTILISATEURS, r.users);
  } catch {
    // Appareil non enregistré : seul le compte connecté peut déverrouiller.
  }
}

export async function utilisateursAppareil(): Promise<UtilisateurAppareil[]> {
  return (await lire<UtilisateurAppareil[]>(UTILISATEURS)) ?? [];
}

/** Ajoute / met à jour l'empreinte du compte connecté (après PATCH /me/mot-de-passe ou connexion). */
export async function memoriserUtilisateur(u: UtilisateurAppareil): Promise<void> {
  const liste = (await utilisateursAppareil()).filter((x) => x.id !== u.id);
  await ecrire(UTILISATEURS, [...liste, u]);
}

/** Vérification locale du code à 4 chiffres (bcrypt, sans réseau). */
export function verifierPin(pin: string, empreinte: string | null): boolean {
  if (!empreinte || !/^\d{4}$/.test(pin)) return false;
  return bcrypt.compareSync(pin, empreinte.replace(/^\$2y\$/, '$2a$'));
}
