import 'fake-indexeddb/auto';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ecouteTest } from '../../calculs/ecoute-test';
import { Donnees } from '../../stockage/donnees';
import { ajouterEcoutes, effacerEcoutes, lireEcoutes } from '../../stockage/stockage';
import { Artiste } from './artiste';

/** Ouvre la fiche de « Nom B », écouté une fois. « Artiste A » a deux écoutes du même titre. */
async function ouvrir() {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  await TestBed.inject(Donnees).charger();
  const fixture = TestBed.createComponent(Artiste);
  fixture.componentRef.setInput('nom', 'Nom B');
  const page = fixture.nativeElement as HTMLElement;
  document.body.append(page);
  await fixture.whenStable();
  const cliquer = async (nom: string) => {
    const boutons = [...page.querySelectorAll('button')];
    boutons.find((b) => (b.ariaLabel ?? b.textContent.trim()) === nom)!.click();
    await fixture.whenStable();
  };
  return {
    cliquer,
    choisir: (artiste: string, action: string) => {
      page.querySelector<HTMLInputElement>('form input')!.value = artiste;
      return cliquer(action);
    },
    titre: () => page.querySelector('h2')!.textContent,
    reunis: () => [...page.querySelectorAll('.groupes span')].map((e) => e.textContent),
    /** Écoutes de chaque titre de la fiche. */
    titres: () =>
      [...page.querySelector('.classement')!.querySelectorAll('.valeur')].map((e) =>
        Number.parseInt(e.textContent.trim(), 10),
      ),
    erreur: () => page.querySelector('.erreur')!.textContent,
  };
}

describe('Fiche artiste', () => {
  beforeEach(async () => {
    localStorage.clear();
    await effacerEcoutes();
    await ajouterEcoutes([
      ecouteTest({ id: '1', artiste: 'Artiste A' }),
      ecouteTest({ id: '2', artiste: 'Artiste A' }),
      ecouteTest({
        id: '3',
        source: 'youtube-music',
        artiste: 'Nom B',
        titre: 'Nom B - Titre (Clip officiel)',
      }),
    ]);
  });
  afterEach(() => {
    localStorage.clear();
    document.body.replaceChildren();
  });

  it('fusionne deux noms, titres compris, puis les sépare', async () => {
    let fiche = await ouvrir();
    await fiche.choisir('Artiste Z', 'Fusionner');
    expect(fiche.erreur()).toContain('Choisissez un artiste');
    expect(fiche.titre()).toBe('Nom B');

    await fiche.choisir('artiste a', 'Fusionner');
    expect(fiche.erreur()).toBe('');
    expect(fiche.titre()).toBe('Artiste A');
    expect(document.activeElement!.tagName).toBe('H2');
    expect(fiche.reunis()).toEqual(['Avec Nom B, sous le nom Artiste A']);
    expect(fiche.titres()).toEqual([3]);
    const enregistres = (await lireEcoutes()).map((e) => `${e.artiste} | ${e.titre}`).sort();
    expect(enregistres).toEqual([
      'Artiste A | Titre',
      'Artiste A | Titre',
      'Nom B | Nom B - Titre (Clip officiel)',
    ]);

    // Le réglage survit à la fermeture du site.
    TestBed.resetTestingModule();
    fiche = await ouvrir();
    expect(fiche.titre()).toBe('Artiste A');

    await fiche.cliquer('Séparer Nom B');
    expect(fiche.titre()).toBe('Nom B');
    expect(fiche.titres()).toEqual([1]);
  });

  it('fusionne un groupe déjà rattaché, et le rattache de nouveau si on les sépare', async () => {
    const fiche = await ouvrir();
    await fiche.choisir('Artiste A', 'Rattacher');
    expect(fiche.reunis()).toEqual(['Avec Nom B']);
    expect(fiche.titres()).toEqual([2, 1]);

    await fiche.cliquer('Fusionner Nom B');
    expect(fiche.reunis()).toEqual(['Avec Nom B, sous le nom Artiste A']);
    expect(fiche.titres()).toEqual([3]);

    await fiche.cliquer('Séparer Nom B');
    expect(fiche.reunis()).toEqual(['Avec Nom B']);
  });
});
