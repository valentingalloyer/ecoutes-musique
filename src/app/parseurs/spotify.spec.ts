import { genererDemo } from '../demo/generateur';
import { ErreurFormat } from './resultat';
import { parserSpotify } from './spotify';

const LIGNE = {
  ts: '2024-03-01T10:04:00Z',
  ms_played: 180_000,
  master_metadata_track_name: 'Danse de sel',
  master_metadata_album_artist_name: 'Les Marées Obliques',
  master_metadata_album_album_name: 'Danses et falaises',
  spotify_track_uri: 'spotify:track:demo1',
  reason_start: 'clickrow',
  reason_end: 'trackdone',
  shuffle: false,
  skipped: null,
  offline: true,
  episode_name: null,
  ip_addr: '192.0.2.1',
  user_agent: 'agent-fictif',
};

const parser = (...lignes: unknown[]) => parserSpotify(JSON.stringify(lignes));

describe('parserSpotify', () => {
  it('convertit une ligne, sans rien garder d’autre que les champs prévus', () => {
    // Égalité stricte : tout champ en trop (ip_addr, user_agent…) ferait échouer le test.
    expect(parser(LIGNE).ecoutes).toStrictEqual([
      {
        id: 'spotify|1709287440000|spotify:track:demo1|180000',
        source: 'spotify',
        fin: Date.UTC(2024, 2, 1, 10, 4),
        dureeMs: 180_000,
        titre: 'Danse de sel',
        artiste: 'Les Marées Obliques',
        album: 'Danses et falaises',
        uri: 'spotify:track:demo1',
        raisonDebut: 'clickrow',
        raisonFin: 'trackdone',
        aleatoire: false,
        passee: null,
        horsLigne: true,
      },
    ]);
  });

  it('lit tout l’export fictif sans perdre de ligne ni de donnée privée', () => {
    const { lignes } = genererDemo(1, 2020, 1);
    const resultat = parser(...lignes);
    const podcasts = lignes.filter((l) => l.episode_name).length;
    const titres = lignes.filter((l) => l.master_metadata_track_name).length;

    expect(resultat.ecoutes).toHaveLength(titres);
    expect(resultat.nonMusicales).toBe(podcasts);
    expect(resultat.sansTitre).toBe(lignes.length - titres - podcasts);
    expect(resultat.illisibles).toBe(0);
    expect(JSON.stringify(resultat)).not.toMatch(/192\.0\.2\.1|agent-fictif/);
  });

  it('donne le même identifiant à deux lignes identiques, et un autre sinon', () => {
    const ids = parser(
      LIGNE,
      LIGNE,
      { ...LIGNE, ts: '2024-03-01T10:04:01Z' },
      { ...LIGNE, ms_played: 5 },
      { ...LIGNE, spotify_track_uri: 'spotify:track:demo2' },
      { ...LIGNE, spotify_track_uri: null },
      { ...LIGNE, spotify_track_uri: null, master_metadata_track_name: 'Nuit perdue' },
    ).ecoutes.map((e) => e.id);
    expect(ids[0]).toBe(ids[1]);
    expect(new Set(ids).size).toBe(6);
  });

  it('accepte les champs facultatifs absents', () => {
    const { ts, ms_played, master_metadata_track_name, master_metadata_album_artist_name } = LIGNE;
    const [ecoute] = parser({
      ts,
      ms_played,
      master_metadata_track_name,
      master_metadata_album_artist_name,
    }).ecoutes;
    expect(ecoute.album).toBeNull();
    expect(ecoute.passee).toBeNull();
  });

  it('compte les lignes écartées sans bloquer les autres', () => {
    const resultat = parser(
      LIGNE,
      null,
      { ...LIGNE, ts: 'hier' },
      { ...LIGNE, ts: '2024-03-01T10:04:00' },
      { ...LIGNE, ts: '2024-13-45T10:04:00Z' },
      { ...LIGNE, ms_played: null },
      { ...LIGNE, ms_played: -1 },
      { ...LIGNE, master_metadata_album_artist_name: null },
      { ...LIGNE, master_metadata_track_name: null, audiobook_title: 'Livre fictif' },
    );
    expect(resultat.ecoutes).toHaveLength(1);
    expect(resultat.illisibles).toBe(6);
    expect(resultat.sansTitre).toBe(1);
    expect(resultat.nonMusicales).toBe(1);
  });

  it('refuse les mauvais fichiers avec un message clair', () => {
    expect(() => parserSpotify('[{"ts": ')).toThrow(ErreurFormat);
    expect(() => parserSpotify('{}')).toThrow(/pas un historique/);
    expect(() => parser({ autre: 1 })).toThrow(/pas un historique/);
    expect(() => parser({ endTime: '2024-03-01 10:04', msPlayed: 1 })).toThrow(/étendu/);
    expect(parserSpotify('[]').ecoutes).toEqual([]);
  });
});
