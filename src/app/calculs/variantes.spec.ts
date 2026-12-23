import { ecouteTest } from './ecoute-test';
import { trouverVariantes } from './variantes';

const variantes = (...artistes: string[]) => [
  ...trouverVariantes(artistes.map((artiste) => ecouteTest({ artiste }))),
];

describe('trouverVariantes', () => {
  it('garde l’écriture la plus écoutée', () => {
    expect(variantes('solo', 'Solo', 'Solo')).toEqual([['solo', 'Solo']]);
    expect(variantes('SOLO', 'solo', 'solo')).toEqual([['SOLO', 'solo']]);
    expect(variantes('solo', 'Solo')).toEqual([['solo', 'Solo']]);
  });

  it('ignore accents, ponctuation, espaces et façon d’écrire « et »', () => {
    expect(variantes('Été', 'Été', 'Ete')).toEqual([['Ete', 'Été']]);
    expect(variantes('A-B. C', 'A-B. C', 'AB C')).toEqual([['AB C', 'A-B. C']]);
    expect(variantes('Lune & Sel', 'Lune & Sel', 'Lune et Sel', 'Lune and Sel')).toEqual([
      ['Lune and Sel', 'Lune & Sel'],
      ['Lune et Sel', 'Lune & Sel'],
    ]);
  });

  it('ne réunit pas des noms vraiment différents', () => {
    expect(variantes('Solo', 'Solo XYZ', 'Solov3', 'A$', 'A', '!!!', '???', 'か', 'が')).toEqual(
      [],
    );
  });
});
