import { genererDemo } from '../demo/generateur';
import { parserSpotify } from '../parseurs/spotify';
import { formaterDuree } from './duree';
import { ecouteTest } from './ecoute-test';
import { calculerTops } from './tops';

const TOUT = { du: -Infinity, au: Infinity };
const SEUIL = 30_000;

describe('calculerTops', () => {
  it('compte à partir du seuil, mais additionne tout le temps', () => {
    const tops = calculerTops(
      [30_000, 29_999, 60_000].map((dureeMs) => ecouteTest({ dureeMs })),
      TOUT,
      SEUIL,
    );
    expect(tops.artistes).toEqual([
      {
        cle: 'Artiste',
        nom: 'Artiste',
        artiste: null,
        titres: tops.titres,
        ecoutes: 2,
        dureeMs: 119_999,
      },
    ]);
    expect(tops.ecoutes).toBe(2);
    expect(tops.dureeMs).toBe(119_999);
  });

  it('masque ce qui n’a aucune écoute comptée et accepte une durée inconnue', () => {
    const tops = calculerTops(
      [ecouteTest({ artiste: 'Court', dureeMs: 5 }), ecouteTest({ artiste: 'B', dureeMs: null })],
      TOUT,
      SEUIL,
    );
    expect(tops.artistes.map((l) => l.nom)).toEqual(['B']);
  });

  it('regroupe un titre par artiste et non par URI ou album', () => {
    const tops = calculerTops(
      [
        ecouteTest({ uri: 'a', album: 'Album' }),
        ecouteTest({ uri: 'b', album: 'Single' }),
        ecouteTest({ artiste: 'Autre', album: null }),
      ],
      TOUT,
      SEUIL,
    );
    expect(tops.titres.map((l) => [l.artiste, l.ecoutes])).toEqual([
      ['Artiste', 2],
      ['Autre', 1],
    ]);
    expect(tops.albums).toHaveLength(2);
  });

  it('range les titres d’un artiste, sans ceux jamais comptés', () => {
    const tops = calculerTops(
      [
        ecouteTest({ titre: 'A' }),
        ecouteTest({ titre: 'A' }),
        ecouteTest({ titre: 'B' }),
        ecouteTest({ titre: 'Passé', dureeMs: 5 }),
        ecouteTest({ titre: 'A', artiste: 'Duo' }),
      ],
      TOUT,
      SEUIL,
      new Map([['Duo', 'Artiste']]),
    );
    expect(tops.artistes).toHaveLength(1);
    expect(tops.artistes[0].titres?.map((l) => [l.artiste, l.nom, l.ecoutes])).toEqual([
      ['Artiste', 'A', 2],
      ['Artiste', 'B', 1],
      ['Duo', 'A', 1],
    ]);
  });

  it('départage les égalités par le temps d’écoute', () => {
    const tops = calculerTops(
      [ecouteTest({ artiste: 'A' }), ecouteTest({ artiste: 'B', dureeMs: 200_000 })],
      TOUT,
      SEUIL,
    );
    expect(tops.artistes.map((l) => l.nom)).toEqual(['B', 'A']);
  });

  it('filtre sur le début d’écoute : début inclus, fin exclue', () => {
    const ecoutes = [1_000, 2_000, 3_000].map((debut) =>
      ecouteTest({ fin: debut + 180_000, titre: String(debut) }),
    );
    const tops = calculerTops(ecoutes, { du: 1_000, au: 3_000 }, SEUIL);
    expect(tops.titres.map((l) => l.nom)).toEqual(['1000', '2000']);
  });

  it('ne perd aucune écoute sur un export complet', () => {
    const { ecoutes } = parserSpotify(JSON.stringify(genererDemo(1, 2020, 1).lignes));
    const tops = calculerTops(ecoutes, TOUT, SEUIL);
    const somme = tops.titres.reduce((total, l) => total + l.ecoutes, 0);
    expect(somme).toBe(ecoutes.filter((e) => (e.dureeMs ?? 0) >= SEUIL).length);
    expect(tops.artistes[0].nom).toBe('Les Marées Obliques');
  });
});

describe('formaterDuree', () => {
  it('reste lisible à toutes les échelles', () => {
    const minute = 60_000;
    expect([0, 5_000, 45 * minute, 185 * minute, 119.6 * minute].map(formaterDuree)).toEqual([
      '0 min',
      '< 1 min',
      '45 min',
      '3 h 05',
      '2 h 00',
    ]);
    expect(formaterDuree(1_250 * 60 * minute)).toMatch(/^1\s250 h$/);
  });
});
