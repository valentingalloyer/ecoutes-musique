import 'fake-indexeddb/auto';
import { genererDemo } from '../demo/generateur';
import type { Ecoute } from '../modele/ecoute';
import { parserSpotify } from '../parseurs/spotify';
import { ajouterEcoutes, effacerEcoutes, lireEcoutes } from './stockage';

const parId = (a: Ecoute, b: Ecoute) => (a.id < b.id ? -1 : 1);

describe('stockage', () => {
  const { ecoutes } = parserSpotify(JSON.stringify(genererDemo(1, 2020, 1).lignes.slice(0, 2_000)));
  const uniques = [...new Map(ecoutes.map((e) => [e.id, e])).values()].sort(parId);

  beforeEach(() => effacerEcoutes());

  it('relit exactement ce qui a été enregistré, sans les doublons du fichier', async () => {
    expect(uniques.length).toBeLessThan(ecoutes.length);
    expect(await ajouterEcoutes(ecoutes)).toBe(uniques.length);
    expect((await lireEcoutes()).sort(parId)).toEqual(uniques);
  });

  it('ne crée aucun doublon en réimportant le même fichier', async () => {
    await ajouterEcoutes(ecoutes);
    expect(await ajouterEcoutes(ecoutes)).toBe(0);
    expect(await lireEcoutes()).toHaveLength(uniques.length);
  });

  it('n’ajoute que les nouveautés de deux exports qui se chevauchent', async () => {
    await ajouterEcoutes(uniques.slice(0, 600));
    expect(await ajouterEcoutes(uniques.slice(400, 1_000))).toBe(400);
    expect(await lireEcoutes()).toHaveLength(1_000);
  });

  it('n’enregistre rien si une écriture échoue', async () => {
    const invalide = { ...uniques[1], id: undefined } as unknown as Ecoute;
    await expect(ajouterEcoutes([uniques[0], invalide])).rejects.toThrow();
    expect(await lireEcoutes()).toEqual([]);
  });

  it('efface tout', async () => {
    await ajouterEcoutes(ecoutes);
    await effacerEcoutes();
    expect(await lireEcoutes()).toEqual([]);
  });
});
