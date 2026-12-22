import { ecouteTest } from './ecoute-test';
import { calculerPeriode, etendue } from './periode';

const choix = { du: '', au: '' };
const derniere = new Date(2024, 5, 15, 12).getTime();

describe('periode', () => {
  it('couvre toute une année, en heure locale', () => {
    expect(calculerPeriode({ ...choix, type: 2023 }, derniere)).toEqual({
      du: new Date(2023, 0, 1).getTime(),
      au: new Date(2024, 0, 1).getTime(),
    });
  });

  it('compte les 12 derniers mois depuis la dernière écoute', () => {
    const { du } = calculerPeriode({ ...choix, type: '12-mois' }, derniere);
    expect(new Date(du)).toEqual(new Date(2023, 5, 15, 12));
  });

  it('inclut le dernier jour choisi, même au changement d’heure', () => {
    expect(
      calculerPeriode({ type: 'perso', du: '2024-03-30', au: '2024-03-31' }, derniere),
    ).toEqual({
      du: new Date(2024, 2, 30).getTime(),
      au: new Date(2024, 3, 1).getTime(),
    });
  });

  it('laisse ouverte une borne non remplie', () => {
    const tout = { du: -Infinity, au: Infinity };
    expect(calculerPeriode({ ...choix, type: 'perso' }, derniere)).toEqual(tout);
    expect(calculerPeriode({ type: 'tout', du: '2024-01-01', au: '' }, derniere)).toEqual(tout);
  });

  it('trouve la première et la dernière écoute, dans n’importe quel ordre', () => {
    const ecoutes = [5_000, 1_000, 9_000].map((fin) => ecouteTest({ fin, dureeMs: 1_000 }));
    expect(etendue(ecoutes)).toEqual({ du: 0, au: 8_000 });
    expect(etendue([])).toBeNull();
  });
});
