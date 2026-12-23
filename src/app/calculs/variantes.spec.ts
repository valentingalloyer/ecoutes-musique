import type { Ecoute } from '../modele/ecoute';
import { ecouteTest } from './ecoute-test';
import { reunirTitres, trouverVariantes } from './variantes';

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
    expect(variantes('Cœur', 'Cœur', 'COEUR')).toEqual([['COEUR', 'Cœur']]);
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

describe('reunirTitres', () => {
  const ecoute = (titre: string, champs: Partial<Ecoute> = {}) =>
    ecouteTest({ source: 'youtube-music', artiste: 'Lune & Sel', titre, ...champs });
  const reunir = (...ecoutes: Ecoute[]) => reunirTitres(ecoutes, new Map()).map((e) => e.titre);
  const titres = (...noms: string[]) => reunir(...noms.map((nom) => ecoute(nom)));

  it.each([
    'Marée (Clip officiel)',
    'MARÉE [CLIP OFFICIEL]',
    'Maree (Clip Officiel 2024)',
    'Marée (Clip)',
    'Marée (Street Clip)',
    'Marée (Vidéo officielle)',
    'Marée (Official Music Video)',
    'Marée (Official Video) [4K]',
    'Marée (Official Video) HD',
    'Marée (Audio)',
    'Marée (Lyric Video)',
    'Marée (avec paroles)',
    'Marée [Visualizer]',
    'Marée [M/V]',
    'Marée - Clip Officiel',
    'Marée - Vidéo Clip Officiel',
    'Marée | Official Music Video HD',
    'MARÉE // CLIP OFFICIEL',
    'Marée - (Audio officiel)',
    'Lune & Sel - Marée',
    'LUNE ET SEL – "Marée" (Clip officiel)',
    '[Clip officiel] Lune & Sel : Marée',
    'Lune & Sel - Marée - Clip officiel',
  ])('réunit « %s » avec « Marée »', (autre) => {
    expect(titres('Marée', autre, autre)).toEqual(['Marée', 'Marée', 'Marée']);
  });

  it.each([
    'Marée (Live)',
    'Marée (Official Live Video)',
    'Marée (Remix)',
    'Marée (Acoustique)',
    'Marée - Remastered 2011',
    'Marée (2011)',
    'Marée (feat. Vent)',
    'Marée (with Vent)',
    'Marée (Instrumental)',
    'Marée (8D Audio)',
    'Marée 2',
    'Marée Audio',
    'Autre - Marée',
    'Autre feat. Lune & Sel - Marée',
  ])('laisse « %s » à part', (autre) => {
    expect(titres('Marée', autre)).toEqual(['Marée', autre]);
  });

  it('réunit les écritures d’un même invité ou d’une même version', () => {
    for (const autre of [
      'Marée ft. Vent',
      'Marée (Official Video) ft. Vent',
      'Lune & Sel - Marée Feat Vent (Clip officiel)',
      'LUNE & SEL feat. Vent - Marée (Clip officiel)',
      'Lune & Sel (ft. Vent) - Marée',
    ]) {
      expect(titres('Marée (feat. Vent)', autre)).toEqual(Array(2).fill('Marée (feat. Vent)'));
    }
    expect(titres('Marée - Live', 'Marée - Live', 'Marée (Live) [Clip officiel]')).toEqual(
      Array(3).fill('Marée - Live'),
    );
  });

  it('nettoie même un titre sans doublon, mais ne le vide jamais', () => {
    expect(titres('Lune & Sel - Marée (Clip officiel)')).toEqual(['Marée']);
    expect(titres('Video (Official Video)', 'Lune & Sel - Audio')).toEqual(['Video', 'Audio']);
    for (const titre of ['(Audio)', 'Clip officiel', 'Paroles, paroles', '...', 'Lune & Sel']) {
      expect(titres(titre)).toEqual([titre]);
    }
  });

  it('garde sur Spotify les chansons qui portent le nom de l’artiste', () => {
    const titre = 'Lune & Sel - 2015 Remaster';
    expect(reunir(ecoute(titre, { source: 'spotify' }))).toEqual([titre]);
  });

  it('ne mélange pas les artistes, mais reconnaît un nom fusionné', () => {
    const ecoutes = ['Marée', 'Nom B - Marée', 'Autre - Marée'].map((titre) => ecoute(titre));
    ecoutes.push(ecoute('MARÉE', { artiste: 'Autre' }));
    expect(reunir(...ecoutes)).toEqual(['Marée', 'Nom B - Marée', 'Autre - Marée', 'MARÉE']);
    const fusions = new Map([['NOM B', 'Lune & Sel']]);
    expect(reunirTitres(ecoutes, fusions).map((e) => e.titre)).toEqual([
      'Marée',
      'Marée',
      'Autre - Marée',
      'MARÉE',
    ]);
  });
});
