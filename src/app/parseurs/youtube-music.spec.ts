import { parserFichier } from './parseur';
import { lireDateTakeout, parserYoutubeHtml, parserYoutubeJson } from './youtube-music';

const LIGNE = {
  header: 'YouTube Music',
  title: 'Vous avez regardé Danse & sel',
  titleUrl: 'https://music.youtube.com/watch?v=demo_-1',
  subtitles: [{ name: 'Les Marées Obliques - Topic', url: 'https://www.youtube.com/channel/demo' }],
  time: '2023-01-05T17:22:31.456Z',
  products: ['YouTube'],
};

const cellule = (service: string, corps: string) =>
  `<div class="outer-cell mdl-cell mdl-shadow--2dp"><div class="mdl-grid"><div class="header-cell mdl-cell"><p class="mdl-typography--title">${service}<br></p></div><div class="content-cell mdl-cell mdl-cell--6-col mdl-typography--body-1">${corps}</div><div class="content-cell mdl-cell mdl-typography--body-1 mdl-typography--text-right"></div><div class="content-cell mdl-typography--caption"><b>Produits :</b><br>&emsp;YouTube<br></div></div></div>`;

const HTML = cellule(
  'YouTube Music',
  'Vous avez regardé <a href="https://music.youtube.com/watch?v=demo_-1">Danse &amp; sel</a><br><a href="https://www.youtube.com/channel/demo">Les Marées Obliques - Topic</a><br>5 janv. 2023, 18:22:31 CET',
);

const json = (...lignes: unknown[]) => parserYoutubeJson(JSON.stringify(lignes));

describe('YouTube Music', () => {
  it('convertit une ligne JSON', () => {
    expect(json(LIGNE).ecoutes).toStrictEqual([
      {
        id: 'youtube-music|1672939351000|demo_-1',
        source: 'youtube-music',
        fin: Date.UTC(2023, 0, 5, 17, 22, 31),
        dureeMs: null,
        titre: 'Danse & sel',
        artiste: 'Les Marées Obliques',
        album: null,
        uri: 'youtube:demo_-1',
        raisonDebut: null,
        raisonFin: null,
        aleatoire: null,
        passee: null,
        horsLigne: null,
      },
    ]);
  });

  it('donne exactement la même écoute en HTML et en JSON', () => {
    expect(parserYoutubeHtml(`<body>${HTML}</body>`)).toEqual(json(LIGNE));
  });

  it('enlève le préfixe anglais et garde les autres noms de chaîne', () => {
    const [ecoute] = json({
      ...LIGNE,
      title: 'Watched Topic - Live',
      subtitles: [{ name: 'Groupe Fictif' }],
    }).ecoutes;
    expect([ecoute.titre, ecoute.artiste]).toEqual(['Topic - Live', 'Groupe Fictif']);
  });

  it('ne prend pas la chaîne fourre-tout « Release » pour un artiste', () => {
    const artiste = (name: string) => json({ ...LIGNE, subtitles: [{ name }] }).ecoutes[0].artiste;
    expect(artiste('Release - Topic')).toBe('Artiste inconnu');
    expect(artiste('Release')).toBe('Release');
  });

  it('écarte vidéos ordinaires, titres supprimés et dates illisibles', () => {
    const attendu = { nonMusicales: 1, sansTitre: 2, illisibles: 1 };
    const { ecoutes, ...ecartees } = json(
      LIGNE,
      { ...LIGNE, header: 'YouTube', titleUrl: 'https://www.youtube.com/watch?v=x' },
      { ...LIGNE, subtitles: undefined },
      { ...LIGNE, title: 'Watched https://music.youtube.com/watch?v=x' },
      { ...LIGNE, time: 'hier' },
    );
    expect(ecoutes).toHaveLength(1);
    expect(ecartees).toEqual(attendu);

    const html = parserYoutubeHtml(
      HTML +
        HTML.replaceAll('YouTube Music', 'YouTube').replace('music.youtube', 'www.youtube') +
        cellule(
          'YouTube Music',
          'Vous avez regardé une vidéo supprimée<br>5 janv. 2023, 18:22:31 CET',
        ) +
        HTML.replace('Danse &amp; sel', 'https://music.youtube.com/watch?v=x') +
        HTML.replace('CET', 'XYZ'),
    );
    expect(html.ecoutes).toHaveLength(1);
    expect(html).toMatchObject(attendu);
  });

  it('refuse un fichier étranger', () => {
    expect(() => parserYoutubeHtml('<html></html>')).toThrow(/pas un historique/);
    expect(() => parserYoutubeJson('[{"header"')).toThrow(/abîmé/);
  });

  it('choisit le parseur selon le contenu', () => {
    expect(parserFichier('a.json', JSON.stringify([LIGNE], null, 2)).ecoutes).toHaveLength(1);
    expect(parserFichier('a.html', HTML).ecoutes).toHaveLength(1);
    expect(() => parserFichier('a.json', '[{"autre":1}]')).toThrow(/pas un historique/);
  });
});

describe('lireDateTakeout', () => {
  const attendue = Date.UTC(2023, 0, 5, 17, 22, 31);

  it.each([
    '5 janv. 2023, 18:22:31 CET',
    '5 janv. 2023 à 18:22:31 CET',
    '5 janvier 2023, 18:22:31 UTC+1',
    'Jan 5, 2023, 6:22:31 PM CET',
    '5 Jan 2023, 17:22:31 GMT',
    'Jan 5, 2023, 12:22:31 PM EST',
    '5 janv. 2023, 22:52:31 UTC+05:30',
    '5 janv. 2023, 14:22:31 UTC−3',
  ])('lit « %s »', (date) => expect(lireDateTakeout(date)).toBe(attendue));

  it('distingue tous les mois français et anglais', () => {
    const fr = 'janv. févr. mars avr. mai juin juil. août sept. oct. nov. déc.'.split(' ');
    const en = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
    const mois = (date: string) => new Date(lireDateTakeout(date)).getUTCMonth();
    fr.forEach((nom, i) => expect(mois(`2 ${nom} 2023, 12:00:00 UTC`)).toBe(i));
    en.forEach((nom, i) => expect(mois(`${nom} 2, 2023, 12:00:00 PM UTC`)).toBe(i));
  });

  it('gère minuit en anglais, l’heure d’été et le 1er', () => {
    expect(lireDateTakeout('Jul 1, 2023, 12:05:00 AM UTC')).toBe(Date.UTC(2023, 6, 1, 0, 5));
    expect(lireDateTakeout('1er juil. 2023, 02:05:00 CEST')).toBe(Date.UTC(2023, 6, 1, 0, 5));
  });

  it('ne devine jamais une date', () => {
    for (const date of ['', '5 xyz 2023, 18:22:31 CET', '5 janv. 2023, 18:22:31 XYZ', 'hier']) {
      expect(lireDateTakeout(date)).toBeNaN();
    }
  });
});
