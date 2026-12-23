import 'fake-indexeddb/auto';
import { strToU8, zipSync } from 'fflate';
import { calculerTops } from '../calculs/tops';
import { genererDemo } from '../demo/generateur';
import { compterEcoutes, effacerEcoutes, lireEcoutes } from '../stockage/stockage';
import { importerDemo, importerFichiers } from './importer';

const DOSSIER = 'Spotify Extended Streaming History/';
const lignes = genererDemo(1, 2020, 1).lignes.slice(0, 1_000);
const json = (debut: number, fin: number) => JSON.stringify(lignes.slice(debut, fin));
const fichier = (nom: string, contenu: BlobPart) => new File([contenu], nom);
const zip = (contenu: Record<string, string>) =>
  zipSync(
    Object.fromEntries(Object.entries(contenu).map(([nom, texte]) => [nom, strToU8(texte)])),
  ) as Uint8Array<ArrayBuffer>;
const rien = () => undefined;

describe('importerFichiers', () => {
  beforeEach(() => effacerEcoutes());

  it('importe un ZIP en ne gardant que les historiques audio', async () => {
    const etapes: string[] = [];
    const bilan = await importerFichiers(
      [
        fichier(
          'my_spotify_data.zip',
          zip({
            [`${DOSSIER}Streaming_History_Audio_2020_0.json`]: json(0, 500),
            [`${DOSSIER}Streaming_History_Audio_2020_1.json`]: json(500, 1_000),
            [`${DOSSIER}Streaming_History_Video_2020.json`]: 'à ne pas lire',
            [`__MACOSX/${DOSSIER}._Streaming_History_Audio_2020_0.json`]: 'à ne pas lire',
          }),
        ),
      ],
      (fait, total) => etapes.push(`${fait}/${total}`),
    );
    expect(bilan.erreurs).toEqual([]);
    expect(etapes).toEqual(['0/2', '1/2']);
    expect((await compterEcoutes()).total).toBe(bilan.nouvelles);
    const { nouvelles, doublons, nonMusicales, sansTitre } = bilan;
    expect(nouvelles + doublons + nonMusicales + sansTitre).toBe(1_000);
  });

  it('donne le même résultat en JSON, sans doublon au réimport', async () => {
    const fichiers = [fichier('Streaming_History_Audio_2020_0.json', json(0, 1_000))];
    const premier = await importerFichiers(fichiers, rien);
    const second = await importerFichiers(fichiers, rien);
    expect(premier.nouvelles).toBeGreaterThan(900);
    expect(second.nouvelles).toBe(0);
    expect(second.doublons).toBe(premier.nouvelles + premier.doublons);
  });

  it('additionne Spotify et YouTube Music pour un même titre', async () => {
    const spotify = fichier('Streaming_History_Audio_2020_0.json', json(0, 100));
    await importerFichiers([spotify], rien);
    const { titre, artiste } = (await lireEcoutes())[0];
    const youtube = JSON.stringify([
      {
        header: 'YouTube Music',
        title: `Vous avez regardé ${titre}`,
        titleUrl: 'https://music.youtube.com/watch?v=demo',
        subtitles: [{ name: `${artiste} - Topic` }],
        time: '2025-01-05T17:22:31.456Z',
      },
    ]);
    const compter = async () =>
      calculerTops(await lireEcoutes(), { du: -Infinity, au: Infinity }, 0).titres.find(
        (t) => t.nom === titre && t.artiste === artiste,
      )!.ecoutes;
    const avant = await compter();
    const bilan = await importerFichiers([fichier('watch-history.json', youtube)], rien);
    expect(bilan).toMatchObject({ nouvelles: 1, erreurs: [] });
    expect(await compter()).toBe(avant + 1);
  });

  it('signale les fichiers refusés et importe quand même les autres', async () => {
    const bilan = await importerFichiers(
      [
        fichier('notes.txt', 'x'),
        fichier('casse.zip', 'pas un zip'),
        fichier('autre.zip', zip({ 'photo.json': '[]' })),
        fichier('simple.zip', zip({ 'Spotify Account Data/StreamingHistory_music_0.json': '[]' })),
        fichier('casse.json', '[{'),
        fichier('Streaming_History_Video_2020.json', '[]'),
        fichier('bon.json', json(0, 100)),
      ],
      rien,
    );
    expect(bilan.nouvelles).toBeGreaterThan(80);
    expect(Object.fromEntries(bilan.erreurs.map((e) => [e.fichier, e.message]))).toEqual({
      'notes.txt': expect.stringContaining('ZIP, JSON ou HTML'),
      'casse.zip': expect.stringContaining('abîmé'),
      'autre.zip': expect.stringContaining('ne contient pas'),
      'simple.zip': expect.stringContaining('étendu'),
      'casse.json': expect.stringContaining('abîmé'),
      'Streaming_History_Video_2020.json': expect.stringContaining('vidéos'),
    });
  });

  it('trouve l’historique YouTube dans un Takeout, sans celui des recherches', async () => {
    const ligne = {
      header: 'YouTube Music',
      title: 'Watched Nuit perdue',
      titleUrl: 'https://music.youtube.com/watch?v=demo',
      subtitles: [{ name: 'Groupe Fictif - Topic' }],
      time: '2023-01-05T17:22:31.456Z',
    };
    const takeout = zip({
      'Takeout/YouTube et YouTube Music/historique/watch-history.json': JSON.stringify([ligne]),
      'Takeout/YouTube et YouTube Music/historique/search-history.json': 'à ne pas lire',
      'Takeout/YouTube et YouTube Music/playlists/a.csv': 'à ne pas lire',
      'Takeout/archive_browser.html': 'à ne pas lire',
    });
    const bilan = await importerFichiers([fichier('takeout.zip', takeout)], rien);
    expect(bilan).toMatchObject({ nouvelles: 1, erreurs: [] });
    expect((await lireEcoutes())[0].source).toBe('youtube-music');
  });

  it('remplace les données fictives par les vraies, jamais par un fichier refusé', async () => {
    await importerDemo(lignes);
    const demo = await compterEcoutes();
    expect(demo.demo).toBe(demo.total);
    expect(demo.total).toBeGreaterThan(900);

    await importerFichiers([fichier('casse.json', '[{')], rien);
    expect(await compterEcoutes()).toEqual(demo);

    await importerFichiers([fichier('bon.json', json(0, 100))], rien);
    expect((await lireEcoutes()).every((e) => e.source === 'spotify')).toBe(true);
  });
});
