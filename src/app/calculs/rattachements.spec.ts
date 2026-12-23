import { ecouteTest } from './ecoute-test';
import { calculerOublies } from './oublies';
import { detacher, lireRattachements, rattacher, renommer } from './rattachements';
import { calculerTops } from './tops';

const TOUT = { du: -Infinity, au: Infinity };
const SEUIL = 30_000;
const aucun = new Map<string, string>();

describe('rattachements', () => {
  it('reste à un seul niveau, sans boucle', () => {
    const duo = rattacher(aucun, 'Duo', 'Groupe');
    expect([...rattacher(duo, 'Groupe', 'Solo')].sort()).toEqual([
      ['Duo', 'Solo'],
      ['Groupe', 'Solo'],
    ]);
    expect([...rattacher(duo, 'Trio', 'Duo')]).toContainEqual(['Trio', 'Groupe']);
    expect(rattacher(duo, 'Groupe', 'Duo')).toBe(duo);
    expect(rattacher(aucun, 'Solo', 'Solo')).toBe(aucun);
    expect([...detacher(duo, 'Duo')]).toEqual([]);
  });

  it('relit ce qui est enregistré et ignore le reste', () => {
    const duo = rattacher(aucun, 'Duo', 'Solo');
    expect(lireRattachements(JSON.stringify([...duo]))).toEqual(duo);
    expect([...lireRattachements('[["Duo","Solo"],["x"],[1,2],null]')]).toEqual([['Duo', 'Solo']]);
    for (const abime of [null, '', '{', '{}', '3', 'null']) {
      expect(lireRattachements(abime).size).toBe(0);
    }
  });

  it('suit les noms fusionnés', () => {
    const fusion = rattacher(aucun, 'Solo Officiel', 'Solo');
    expect([...renommer(rattacher(aucun, 'Duo', 'Solo Officiel'), fusion)]).toEqual([
      ['Duo', 'Solo'],
    ]);
    expect([...renommer(rattacher(aucun, 'Solo Officiel', 'Solo'), fusion)]).toEqual([]);
  });

  it('additionne les artistes, mais garde le vrai nom des titres et albums', () => {
    const ecoutes = ['Duo', 'Solo', 'Duo'].map((artiste) => ecouteTest({ artiste }));
    const tops = calculerTops(ecoutes, TOUT, SEUIL, rattacher(aucun, 'Duo', 'Solo'));
    expect(tops.artistes.map((l) => [l.nom, l.ecoutes])).toEqual([['Solo', 3]]);
    expect(tops.titres.map((l) => l.artiste)).toEqual(['Duo', 'Solo']);
    expect(tops.albums.map((l) => l.artiste)).toEqual(['Duo', 'Solo']);
  });

  it('n’oublie pas un artiste dont le groupe est encore écouté', () => {
    const de = (artiste: string, annee: number) =>
      Array.from({ length: 30 }, () =>
        ecouteTest({ artiste, fin: new Date(annee, 5, 1).getTime() }),
      );
    const noms = (ecoutes: ReturnType<typeof de>, cible: string) =>
      calculerOublies(ecoutes, SEUIL, rattacher(aucun, 'Duo', cible)).artistes.map(
        (a) => a.artiste,
      );
    // 30 + 30 écoutes anciennes : le total atteint 50.
    const anciennes = [...de('Solo', 2020), ...de('Duo', 2020), ...de('Autre', 2024)];
    expect(noms(anciennes, 'Solo')).toEqual(['Solo']);
    expect(noms([...anciennes, ...de('Solo', 2021), ...de('Duo', 2024)], 'Solo')).toEqual([]);
  });
});
