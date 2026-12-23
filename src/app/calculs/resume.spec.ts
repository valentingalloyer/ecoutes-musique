import type { Ecoute } from '../modele/ecoute';
import { ecouteTest } from './ecoute-test';
import { ecrireResume } from './resume';

const SEUIL = 30_000;
const TOUT = { du: -Infinity, au: Infinity };
/** Midi, heure locale. */
const le = (annee: number, mois: number, jour: number) =>
  new Date(annee, mois - 1, jour, 12).getTime();
const ecouter = (debut: number, champs: Partial<Ecoute>) =>
  ecouteTest({ fin: debut + SEUIL, dureeMs: SEUIL, ...champs });
/** Les espaces insécables des nombres et des dates deviennent ordinaires. */
const lisible = (texte: string) => texte.replace(/[\u00a0\u2009\u202f]/g, ' ');

describe('ecrireResume', () => {
  it('résume la période et finit sur la question', () => {
    const groupe = { titre: 'Titre 1', artiste: 'Groupe A', album: 'Album 1', uri: 'uri-secret' };
    const ecoutes = [
      ...[1, 2, 3].map((jour) => ecouter(le(2024, 1, jour), groupe)),
      ecouteTest({
        fin: le(2024, 2, 1),
        dureeMs: null,
        titre: 'Titre 2',
        artiste: 'Artiste B',
        album: null,
      }),
    ];
    const heures = Array.from({ length: 24 }, (_, h) => `${h} h (${h === 12 ? 4 : 0})`);
    const texte = ecrireResume(ecoutes, TOUT, SEUIL, new Map([['Groupe A', 'Artiste B']]));
    expect(lisible(texte).split('\n').slice(1)).toEqual([
      '',
      'Période : 1 janvier – 1 février 2024',
      'Total : 4 écoutes, 2 min',
      'Jours avec musique : 4',
      'Une écoute compte à partir de 30 s.',
      'Durée inconnue pour 1 écoute : YouTube Music ne la fournit pas.',
      'Groupe A compte comme Artiste B dans les artistes.',
      '',
      'Écoutes par mois : janvier 2024 (3 écoutes, 2 min), février 2024 (1 écoute)',
      'Écoutes par jour de la semaine : lundi (1), mardi (1), mercredi (1), jeudi (1), vendredi (0), samedi (0), dimanche (0)',
      `Écoutes par heure : ${heures.join(', ')}`,
      '',
      '## Artistes les plus écoutés (1 en tout)',
      '1. Artiste B : 4 écoutes, 2 min, 2 titres',
      '',
      '## Titres les plus écoutés (2 en tout)',
      '1. Titre 1 – Groupe A : 3 écoutes, 2 min',
      '2. Titre 2 – Artiste B : 1 écoute',
      '',
      '## Albums les plus écoutés (1 en tout)',
      '1. Album 1 – Groupe A : 3 écoutes, 2 min',
      '',
      'Ma question : ',
    ]);
  });

  it('garde obsessions et oubliés de tout l’historique, mais les tops de la période', () => {
    const ecoutes = [
      ...Array.from({ length: 50 }, () => ecouter(le(2020, 3, 1), { artiste: 'Ancien' })),
      ...Array.from({ length: 60 }, (_, i) =>
        ecouter(le(2024, 5, 1), { titre: `Récent ${i}`, artiste: `Artiste ${i}`, album: null }),
      ),
    ];
    const periode = { du: le(2024, 1, 1), au: le(2025, 1, 1) };
    const texte = lisible(ecrireResume(ecoutes, periode, SEUIL));
    expect(texte).toContain('Période : 1 janvier – 1 mai 2024\nTotal : 60 écoutes');
    expect(texte).toContain('## Titres les plus écoutés (60 en tout)');
    expect(texte).toContain('\n50. ');
    expect(texte).not.toContain('\n51. ');
    expect(texte).not.toContain('## Albums');
    expect(texte).toContain(
      '1. Titre – Ancien : 50 écoutes, 1 mars 2020, 100 % de mes écoutes sur 30 jours\n',
    );
    expect(texte).toContain('1. Ancien : 50 écoutes, la dernière le 1 mars 2020\n');
  });
});
