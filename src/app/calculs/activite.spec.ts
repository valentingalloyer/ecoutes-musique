import { genererDemo } from '../demo/generateur';
import { parserSpotify } from '../parseurs/spotify';
import {
  calculerActivite,
  calculerSeuils,
  calendrier,
  niveau,
  regrouper,
  type Mesure,
} from './activite';
import { ecouteTest } from './ecoute-test';

const TOUT = { du: -Infinity, au: Infinity };
const SEUIL = 30_000;
const DUREE = 180_000;
/** Écoute commençant à cette date locale. */
const debutant = (...date: [number, number, number, number, number]) =>
  ecouteTest({ fin: new Date(...date).getTime() + DUREE });

describe('calculerActivite', () => {
  it('range une écoute au jour et à l’heure locale de son début', () => {
    // Dimanche 31 décembre 2023 à 23 h 59, terminée l'année suivante.
    const { jours, semaine } = calculerActivite([debutant(2023, 11, 31, 23, 59)], TOUT, SEUIL);
    expect([...jours]).toEqual([['2023-12-31', { ecoutes: 1, dureeMs: DUREE }]]);
    expect(semaine[6][23]).toEqual({ ecoutes: 1, dureeMs: DUREE });
  });

  it('commence la semaine le lundi', () => {
    const { semaine } = calculerActivite([debutant(2024, 0, 1, 8, 0)], TOUT, SEUIL);
    expect(semaine[0][8].ecoutes).toBe(1);
  });

  it('applique le seuil aux écoutes et non au temps, et compte les durées inconnues', () => {
    const activite = calculerActivite(
      [ecouteTest({ dureeMs: 10_000 }), ecouteTest({ dureeMs: null }), ecouteTest()],
      TOUT,
      SEUIL,
    );
    expect(activite).toMatchObject({ ecoutes: 2, dureeMs: 190_000, sansDuree: 1 });
  });

  it('respecte la période', () => {
    const ecoutes = [debutant(2022, 5, 1, 8, 0), debutant(2023, 5, 1, 8, 0)];
    const periode = { du: new Date(2023, 0, 1).getTime(), au: Infinity };
    expect([...calculerActivite(ecoutes, periode, SEUIL).jours.keys()]).toEqual(['2023-06-01']);
  });

  it('donne le même total dans toutes les vues d’un export complet', () => {
    const { ecoutes } = parserSpotify(JSON.stringify(genererDemo(1, 2020, 3).lignes));
    const activite = calculerActivite(ecoutes, TOUT, SEUIL);
    const somme = (mesures: Iterable<Mesure>) =>
      [...mesures].reduce(
        (total, m) => ({
          ecoutes: total.ecoutes + m.ecoutes,
          dureeMs: total.dureeMs + m.dureeMs,
        }),
        { ecoutes: 0, dureeMs: 0 },
      );
    const attendu = { ecoutes: activite.ecoutes, dureeMs: activite.dureeMs };
    expect(somme(activite.jours.values())).toEqual(attendu);
    expect(somme(activite.semaine.flat())).toEqual(attendu);
    expect(somme(regrouper(activite.jours))).toEqual(attendu);
  });
});

describe('regrouper', () => {
  const jours = (...cles: string[]) =>
    new Map(cles.map((cle) => [cle, { ecoutes: 1, dureeMs: 5 }]));

  it('regroupe par mois en gardant les mois vides, dans n’importe quel ordre', () => {
    const tranches = regrouper(jours('2024-02-03', '2023-12-31', '2023-12-01'));
    expect(tranches.map((t) => [t.annee, t.mois, t.ecoutes])).toEqual([
      [2023, 11, 2],
      [2024, 0, 0],
      [2024, 1, 1],
    ]);
  });

  it('passe aux années au-delà de 24 mois', () => {
    expect(regrouper(jours('2022-01-01', '2023-12-31'))).toHaveLength(24);
    const tranches = regrouper(jours('2021-12-31', '2024-01-01'));
    expect(tranches.map((t) => [t.annee, t.mois, t.ecoutes])).toEqual([
      [2021, null, 1],
      [2022, null, 0],
      [2023, null, 0],
      [2024, null, 1],
    ]);
    expect(regrouper(new Map())).toEqual([]);
  });
});

describe('calendrier', () => {
  it('gère les années bissextiles et le premier jour du mois', () => {
    const mois = calendrier(2024);
    expect(mois).toHaveLength(12);
    expect(mois[1].jours).toHaveLength(29);
    // 1er janvier 2024 : lundi. 1er septembre 2024 : dimanche.
    expect([mois[0].decalage, mois[8].decalage]).toEqual([0, 6]);
    expect(mois[11].jours[30]).toEqual({ numero: 31, cle: '2024-12-31' });
    expect(calendrier(2023)[1].jours).toHaveLength(28);
  });
});

describe('niveaux de couleur', () => {
  it('répartit les valeurs en huit niveaux, zéro à part', () => {
    const seuils = calculerSeuils(Array.from({ length: 139 }, (_, i) => i));
    expect(seuils).toEqual([3, 9, 20, 35, 54, 78, 105]);
    expect([0, 1, 10, 62, 138].map((v) => niveau(v, seuils))).toEqual([0, 1, 3, 6, 8]);
  });

  it('supporte peu de valeurs différentes', () => {
    expect(calculerSeuils([])).toEqual([]);
    expect(calculerSeuils([5, 5, 5])).toEqual([]);
    expect(calculerSeuils([3, 3, 3, 3, 2, 0])).toEqual([2]);
    expect(niveau(5, [])).toBe(1);
  });
});
