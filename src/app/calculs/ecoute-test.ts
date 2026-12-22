import type { Ecoute } from '../modele/ecoute';

/** Fabrique une écoute fictive pour les tests. */
export function ecouteTest(champs: Partial<Ecoute> = {}): Ecoute {
  return {
    id: 'test',
    source: 'spotify',
    fin: Date.UTC(2024, 5, 15, 12),
    dureeMs: 180_000,
    titre: 'Titre',
    artiste: 'Artiste',
    album: 'Album',
    uri: null,
    raisonDebut: null,
    raisonFin: null,
    aleatoire: null,
    passee: null,
    horsLigne: null,
    ...champs,
  };
}
