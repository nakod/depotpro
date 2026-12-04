/** Erreur de validation d'un champ (422). */
export interface Violation {
  propertyPath: string;
  message: string;
}

/**
 * Erreur renvoyée par l'API au format application/problem+json (modèle
 * auto-moto) : détail lisible, statut HTTP, violations par champ.
 */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly violations: Violation[] = [],
  ) {
    super(message);
    this.name = 'ApiError';
  }

  static async fromResponse(response: Response): Promise<ApiError> {
    let body: Record<string, unknown> = {};
    try {
      body = await response.json();
    } catch {
      // Corps vide ou non JSON : message générique.
    }
    const violations = Array.isArray(body.violations) ? (body.violations as Violation[]) : [];
    const detail = typeof body.detail === 'string' ? body.detail : typeof body.message === 'string' ? body.message : '';

    return new ApiError(response.status, detail || defaultMessage(response.status), violations);
  }

  /** Erreurs par champ pour un formulaire : { telephone: 'message' }. */
  fieldErrors(): Record<string, string> {
    const errors: Record<string, string> = {};
    for (const v of this.violations) {
      errors[v.propertyPath] ??= v.message;
    }
    return errors;
  }

  get reseau(): boolean {
    return this.status === 0;
  }
}

export function defaultMessage(status: number): string {
  if (status === 0) return 'Pas de connexion au serveur. Vérifiez votre réseau.';
  if (status === 401) return 'Session expirée : reconnectez-vous.';
  if (status === 403) return "Vous n'avez pas les droits pour cette action.";
  if (status === 404) return 'Élément introuvable.';
  if (status === 409) return 'Conflit : les données ont changé entre-temps.';
  if (status === 422) return 'Certaines informations sont invalides.';
  return 'Une erreur est survenue. Réessayez.';
}

/** Message d'une erreur quelconque. */
export function messageErreur(e: unknown): string {
  return e instanceof Error ? e.message : 'Une erreur est survenue.';
}
