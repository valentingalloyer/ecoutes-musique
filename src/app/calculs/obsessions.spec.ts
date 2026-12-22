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

  it('exige 15 écoutes en 30 jours', () => {
    expect(calculer(serie(0, 14), finHistorique(300))).toEqual([]);
    expect(calculer(serie(0, 15), finHistorique(300))).toMatchObject([
      { pic: 15, ecoutes: 15, du: DEPART - SEUIL, abandonnee: true },
    ]);
    // 20 écoutes, mais jamais plus de 10 en 30 jours.
    expect(calculer(serie(0, 20, 3), finHistorique(300))).toEqual([]);
  });

  it('tolère jusqu’à 10 % du pic dans les 90 jours suivants', () => {
    const boucle = serie(0, 20);
    expect(calculer(boucle, serie(60, 2, 5), finHistorique(300))).toHaveLength(1);
    expect(calculer(boucle, serie(60, 3, 5), finHistorique(300))).toEqual([]);
    // Un retour plus tardif ne change rien.
    expect(calculer(boucle, serie(150, 10, 5), finHistorique(300))).toHaveLength(1);
  });

  it('suit une obsession qui dure plus de 30 jours', () => {
    expect(calculer(serie(0, 70), finHistorique(300))).toMatchObject([{ pic: 30, ecoutes: 70 }]);
  });

  it('ne conclut pas avant 90 jours de recul', () => {
    expect(calculer(serie(0, 20), finHistorique(108))[0].abandonnee).toBe(false);
    expect(calculer(serie(0, 20), finHistorique(109))[0].abandonnee).toBe(true);
  });

  it('garde la période la plus intense d’un titre, dans n’importe quel ordre', () => {
    const [obsession, ...reste] = calculer(finHistorique(600), serie(300, 25), serie(0, 16));
    expect(reste).toEqual([]);
    expect(obsession.pic).toBe(25);
  });

  it('ignore les écoutes sous le seuil', () => {
    expect(calculer(serie(0, 20, 1, { dureeMs: 5 }), finHistorique(300))).toEqual([]);
    expect(calculerObsessions([], SEUIL)).toEqual([]);
  });
});
