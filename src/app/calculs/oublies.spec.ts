import { genererDemo } from '../demo/generateur';
import { ARTISTE_INCONNU } from '../modele/ecoute';
import { parserSpotify } from '../parseurs/spotify';
import { ecouteTest } from './ecoute-test';
import { calculerOublies } from './oublies';

const SEUIL = 30_000;
const ecoutesDe = (artiste: string, nombre: number, date: Date, dureeMs = SEUIL) =>
  Array.from({ length: nombre }, () =>
    ecouteTest({ artiste, dureeMs, fin: date.getTime() + dureeMs }),
  );
const noms = (...groupes: ReturnType<typeof ecoutesDe>[]) =>
  calculerOublies(groupes.flat(), SEUIL).artistes.map((a) => a.artiste);

describe('calculerOublies', () => {
  const recente = ecoutesDe('Actuel', 60, new Date(2024, 5, 15));

  it('retrouve exactement les artistes oubliés des données fictives', () => {
    const demo = genererDemo();
    const { ecoutes } = parserSpotify(JSON.stringify(demo.lignes));
    const { artistes, assezDeRecul } = calculerOublies(ecoutes, SEUIL);
    expect(artistes.map((a) => a.artiste)).toEqual(demo.artistesOublies);
    expect(assezDeRecul).toBe(true);
  });

  it('exige 50 écoutes et 12 mois d’absence avant la dernière écoute importée', () => {
    expect(
      noms(
        recente,
        ecoutesDe('Oublié', 50, new Date(2023, 5, 14)),
        ecoutesDe('Peu écouté', 49, new Date(2023, 5, 14)),
        ecoutesDe('Il y a 12 mois pile', 50, new Date(2023, 5, 15)),
      ),
    ).toEqual(['Oublié']);
  });

  it('retient la dernière écoute, dans n’importe quel ordre', () => {
    const ancien = ecoutesDe('Revenu', 50, new Date(2020, 0, 1));
    expect(noms(ecoutesDe('Revenu', 1, new Date(2024, 0, 1)), ancien, recente)).toEqual([]);
    // Un titre passé tout de suite n'est pas un retour.
    expect(noms(ecoutesDe('Revenu', 1, new Date(2024, 0, 1), 5), ancien, recente)).toEqual([
      'Revenu',
    ]);
  });

  it('n’oublie personne sans recul, ni un artiste inconnu', () => {
    expect(calculerOublies(recente, SEUIL)).toEqual({ artistes: [], assezDeRecul: false });
    expect(calculerOublies([], SEUIL).assezDeRecul).toBe(false);
    expect(noms(recente, ecoutesDe(ARTISTE_INCONNU, 80, new Date(2020, 0, 1)))).toEqual([]);
  });
});
