import type { Ecoute } from '../modele/ecoute';

/** Même clé malgré majuscules, accents, espaces, ponctuation, et « & » écrit « et » ou « and ». */
function cleArtiste(nom: string): string {
  const cle = nom
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&|\band\b/g, ' et ')
    .replace(/[\s\p{P}]/gu, '');
  return cle || nom;
}

/** Écriture à remplacer → écriture la plus écoutée du même artiste. */
export function trouverVariantes(ecoutes: readonly Ecoute[]): ReadonlyMap<string, string> {
  const nombres = new Map<string, number>();
  for (const { artiste } of ecoutes) nombres.set(artiste, (nombres.get(artiste) ?? 0) + 1);

  const parCle = new Map<string, string[]>();
  for (const nom of nombres.keys()) {
    const cle = cleArtiste(nom);
    parCle.set(cle, [...(parCle.get(cle) ?? []), nom]);
  }

  const variantes = new Map<string, string>();
  for (const noms of parCle.values()) {
    // À égalité, l'ordre des caractères place les majuscules d'abord.
    noms.sort((a, b) => nombres.get(b)! - nombres.get(a)! || (a < b ? -1 : 1));
    for (const nom of noms.slice(1)) variantes.set(nom, noms[0]);
  }
  return variantes;
}
