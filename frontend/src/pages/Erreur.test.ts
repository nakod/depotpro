import { describe, expect, it } from 'vitest';
import { ApiError } from '@/api/errors';
import { pageMaintenance } from '@/api/http';
import { messageConnexion } from '@/pages/auth/Connexion';
import { messageErreurPage } from './Erreur';

describe('Connexion, maintenance, erreur', () => {
  it('messages des pages d’erreur', () => {
    expect(messageErreurPage(403)[0]).toBe('Accès refusé');
    expect(messageErreurPage(404)[0]).toBe('Page introuvable');
    expect(messageErreurPage(418)[0]).toBe('Une erreur est survenue');
  });

  it('connexion : 401 = identifiant ou code incorrect', () => {
    expect(messageConnexion(new ApiError(401, 'Bad credentials'))).toBe('Identifiant ou code incorrect.');
    expect(messageConnexion(new ApiError(0, 'Pas de connexion au serveur.'))).toBe('Pas de connexion au serveur.');
    expect(messageConnexion(new Error('x'))).toBe('Connexion impossible.');
  });

  it('maintenance : retour vers l’écran courant', () => {
    expect(pageMaintenance('/vente/nouvelle?x=1')).toMatch(/maintenance\.html\?retour=%2Fvente%2Fnouvelle%3Fx%3D1$/);
  });
});
