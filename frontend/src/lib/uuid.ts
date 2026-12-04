/**
 * UUID v7 (triable par date) généré sur l'appareil : une vente créée hors
 * ligne a déjà son identifiant définitif (../docs/schema-base-de-donnees.md §1).
 */
export function uuidv7(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const ts = BigInt(Date.now());
  for (let i = 0; i < 6; i++) {
    bytes[i] = Number((ts >> BigInt(8 * (5 - i))) & 0xffn);
  }
  bytes[6] = (bytes[6]! & 0x0f) | 0x70;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Identifiant (dernier segment) d'un IRI JSON-LD : /api/clients/<uuid> → <uuid>. */
export function idDe(iri: string | null | undefined): string {
  return (iri ?? '').split('/').pop() ?? '';
}
