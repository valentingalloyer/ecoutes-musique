import type { LigneTop } from '../../calculs/tops';
import { dessinerBarre, titreEn } from './classement';

const titre = (nom: string, ecoutes: number): LigneTop => ({
  cle: nom,
  nom,
  artiste: 'Artiste',
  ecoutes,
  dureeMs: 0,
});

describe('barre des titres', () => {
  const titres = [titre('A', 6), titre('B', 3), titre('C', 1)];

  it('retrouve le titre sous le doigt, bords compris', () => {
    const noms = [-0.1, 0, 0.59, 0.6, 0.89, 0.95, 1].map((p) => titreEn(titres, 10, p).nom);
    expect(noms).toEqual(['A', 'A', 'A', 'B', 'B', 'C', 'C']);
  });

  it('reprend les couleurs après la cinquième et réunit les titres trop minces en gris', () => {
    const barre = dessinerBarre(
      [...Array(6).fill(titre('A', 33)), titre('B', 1), titre('C', 1)],
      200,
    );
    expect(barre.match(/--titre-(\d|autre)/g)).toEqual([
      ...[1, 2, 3, 4, 5, 1].map((n) => `--titre-${n}`),
      '--titre-autre',
    ]);
    expect(barre).toContain('--titre-1) 0% calc(16.5% - min(1px, 4.125%))');
    expect(barre).toContain('--titre-autre) 99% 100%');
  });
});
