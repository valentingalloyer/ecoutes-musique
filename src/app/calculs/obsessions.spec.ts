import { genererDemo } from '../demo/generateur';
import type { Ecoute } from '../modele/ecoute';
import { parserSpotify } from '../parseurs/spotify';
import { ecouteTest } from './ecoute-test';
import { calculerObsessions } from './obsessions';

const SEUIL = 30_000;
const DEPART = new Date(2023, 0, 1, 12).getTime();

/** `nombre` écoutes espacées de `pas` jours, à partir du jour `jour`. */
const serie = (jour: number, nombre: number, pas = 1, champs: Partial<Ecoute> = {}) =>
  Array.from({ length: nombre }, (_, i) =>
    ecouteTest({ fin: DEPART + (jour + i * pas) * 86_400_000, dureeMs: SEUIL, ...champs }),
  );
/** Une écoute d'un autre titre, pour fixer la fin de l'historique. */
const finHistorique = (jour: number) => serie(jour, 1, 1, { titre: 'Autre' });
/** `parJour` écoutes quotidiennes de titres tous différents, pendant 300 jours. */
const fond = (parJour: number) =>
  Array.from({ length: 300 * parJour }, (_, i) =>
    serie(i / parJour, 1, 1, { titre: `Fond ${i}` }),
  ).flat();
const calculer = (...groupes: Ecoute[][]) => calculerObsessions(groupes.flat(), SEUIL);

describe('calculerObsessions', () => {
  it('retrouve exactement les obsessions placées dans les données fictives', () => {
    const demo = genererDemo();
    const { ecoutes } = parserSpotify(JSON.stringify(demo.lignes));
    const cle = (o: { artiste: string; titre: string; abandonnee: boolean }) =>
      `${o.artiste}|${o.titre}|${o.abandonnee}`;
    expect(calculerObsessions(ecoutes, SEUIL).map(cle).sort()).toEqual(
      demo.obsessions.map(cle).sort(),
    );
  });

  it('s’adapte à la quantité de musique écoutée', () => {
    // 10 écoutes : 1,6 % de 600 écoutes en 30 jours, mais 10 % de 90.
    expect(calculer(serie(100, 10), fond(20))).toEqual([]);
    const [obsession, ...reste] = calculer(serie(100, 10), fond(3));
    expect(reste).toEqual([]);
    expect(obsession).toMatchObject({ ecoutes: 10, abandonnee: true });
    expect(obsession.part).toBeCloseTo(0.1, 2);
  });

  it('exige au moins 5 écoutes', () => {
    expect(calculer(serie(0, 4), finHistorique(300))).toEqual([]);
    expect(calculer(serie(0, 5), finHistorique(300))).toMatchObject([
      { part: 1, ecoutes: 5, du: DEPART - SEUIL },
    ]);
  });

  it('ne prend pas les tout premiers jours de l’historique pour une obsession', () => {
    // 6 écoutes sur les 26 des deux premiers jours, mais 1 % des 30 premiers.
    expect(calculer(serie(0, 6, 0.3), fond(20))).toEqual([]);
  });

  it('tolère autant d’écoutes en 90 jours que pendant le pic de 30 jours', () => {
    const boucle = serie(100, 20);
    expect(calculer(boucle, serie(150, 20, 2.9), fond(20))).toHaveLength(1);
    expect(calculer(boucle, serie(150, 21, 2.9), fond(20))).toEqual([]);
    // Un retour plus tardif ne change rien.
    expect(calculer(boucle, serie(215, 30, 2), fond(20))).toHaveLength(1);
  });

  it('peut chercher sous 3 %, pour montrer ce qui s’en approche', () => {
    const ecoutes = [...serie(100, 10), ...fond(20)];
    expect(calculerObsessions(ecoutes, SEUIL)).toEqual([]);
    expect(calculerObsessions(ecoutes, SEUIL, 0)).toMatchObject([{ titre: 'Titre', ecoutes: 10 }]);
  });

  it('suit une obsession qui dure plus de 30 jours', () => {
    expect(calculer(serie(0, 70), finHistorique(300))).toMatchObject([{ ecoutes: 70 }]);
  });

  it('ne conclut pas avant 90 jours de recul', () => {
    expect(calculer(serie(0, 20), finHistorique(108))[0].abandonnee).toBe(false);
    expect(calculer(serie(0, 20), finHistorique(109))[0].abandonnee).toBe(true);
  });

  it('garde la période la plus intense d’un titre, dans n’importe quel ordre', () => {
    const [obsession, ...reste] = calculer(serie(200, 25), serie(0, 16), fond(3));
    expect(reste).toEqual([]);
    expect(obsession.ecoutes).toBe(25);
  });

  it('ignore les écoutes sous le seuil', () => {
    expect(calculer(serie(0, 20, 1, { dureeMs: 5 }), finHistorique(300))).toEqual([]);
    expect(calculerObsessions([], SEUIL)).toEqual([]);
  });
});
