/** Groupe → artiste pour lequel il compte. Un artiste cible n'est jamais lui-même rattaché. */
export type Rattachements = ReadonlyMap<string, string>;

/** Nom sous lequel compter un artiste. */
export function nomCompte(artiste: string, rattachements: Rattachements): string {
  return rattachements.get(artiste) ?? artiste;
}

/** `groupe`, et tout ce qui lui était rattaché, compte désormais comme `artiste`. */
export function rattacher(
  rattachements: Rattachements,
  groupe: string,
  artiste: string,
): Rattachements {
  const cible = nomCompte(artiste, rattachements);
  if (cible === groupe) return rattachements;
  const suite = new Map(rattachements).set(groupe, cible);
  for (const [nom, ancienne] of rattachements) if (ancienne === groupe) suite.set(nom, cible);
  return suite;
}

export function detacher(rattachements: Rattachements, groupe: string): Rattachements {
  const suite = new Map(rattachements);
  suite.delete(groupe);
  return suite;
}

/** Relit les rattachements enregistrés, en ignorant tout contenu inattendu. */
export function lireRattachements(json: string | null): Rattachements {
  let resultat: Rattachements = new Map();
  try {
    const paires: unknown = JSON.parse(json ?? '[]');
    if (!Array.isArray(paires)) return resultat;
    for (const paire of paires as unknown[]) {
      if (!Array.isArray(paire)) continue;
      const [groupe, artiste] = paire as unknown[];
      if (typeof groupe === 'string' && typeof artiste === 'string') {
        resultat = rattacher(resultat, groupe, artiste);
      }
    }
  } catch {
    // Contenu abîmé : on repart sans rattachement.
  }
  return resultat;
}
