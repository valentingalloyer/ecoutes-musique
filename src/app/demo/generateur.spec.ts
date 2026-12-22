import { genererDemo } from './generateur';

const JOUR = 86_400_000;

describe('genererDemo', () => {
  const demo = genererDemo();
  const { lignes } = demo;
  const derniere = Date.parse(lignes[lignes.length - 1].ts);

  it('est reproductible et dépend de la graine', () => {
    expect(genererDemo()).toEqual(demo);
    expect(genererDemo(2).lignes[0]).not.toEqual(lignes[0]);
  });

  it('couvre cinq ans dans l’ordre chronologique, avec un volume réaliste', () => {
    expect(lignes[0].ts.slice(0, 4)).toBe('2020');
    expect(lignes.some((l) => l.ts.startsWith('2024-12'))).toBe(true);
    expect(lignes.every((l, i) => i === 0 || lignes[i - 1].ts <= l.ts)).toBe(true);
    expect(lignes.length).toBeGreaterThan(30_000);
    expect(lignes.length).toBeLessThan(80_000);
  });

  it('contient les cas particuliers d’un vrai export', () => {
    expect(lignes.some((l) => l.ms_played < 30_000)).toBe(true);
    expect(lignes.some((l) => l.skipped === null)).toBe(true);
    expect(lignes.some((l) => l.episode_name !== null)).toBe(true);
    expect(lignes.some((l) => !l.episode_name && !l.master_metadata_track_name)).toBe(true);
    expect(new Set(lignes.map((l) => JSON.stringify(l))).size).toBeLessThan(lignes.length);

    const urisParTitre = new Map<string, Set<string | null>>();
    for (const l of lignes) {
      const cle = `${l.master_metadata_album_artist_name}|${l.master_metadata_track_name}`;
      urisParTitre.set(cle, (urisParTitre.get(cle) ?? new Set()).add(l.spotify_track_uri));
    }
    expect(urisParTitre.get(`Les Marées Obliques|Danse de sel`)?.size).toBe(2);
  });

  it('place des obsessions concentrées sur moins de 30 jours', () => {
    expect(demo.obsessions.filter((o) => o.abandonnee).length).toBeGreaterThan(5);
    expect(demo.obsessions.filter((o) => !o.abandonnee)).toHaveLength(1);
    for (const o of demo.obsessions) {
      const dates = lignes
        .filter(
          (l) =>
            l.ms_played >= 30_000 &&
            l.master_metadata_track_name === o.titre &&
            l.master_metadata_album_artist_name === o.artiste,
        )
        .map((l) => Date.parse(l.ts));
      expect(dates.length).toBeGreaterThanOrEqual(15);
      expect(dates[dates.length - 1] - dates[0]).toBeLessThan(30 * JOUR);
      expect(derniere - dates[dates.length - 1] > 90 * JOUR).toBe(o.abandonnee);
    }
  });

  it('place des artistes très écoutés puis absents depuis plus d’un an', () => {
    for (const artiste of demo.artistesOublies) {
      const dates = lignes
        .filter((l) => l.ms_played >= 30_000 && l.master_metadata_album_artist_name === artiste)
        .map((l) => Date.parse(l.ts));
      expect(dates.length).toBeGreaterThanOrEqual(50);
      expect(derniere - dates[dates.length - 1]).toBeGreaterThan(366 * JOUR);
    }
  });
});
