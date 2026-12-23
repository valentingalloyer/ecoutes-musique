import 'fake-indexeddb/auto';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ecouteTest } from '../../calculs/ecoute-test';
import { Donnees } from '../../stockage/donnees';
import { ajouterEcoutes, effacerEcoutes } from '../../stockage/stockage';
import { TopsPage } from './tops';

describe('Copier mon résumé', () => {
  it('copie le résumé, ou le montre si le navigateur refuse', async () => {
    const writeText = vi.fn((_texte: string) => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const donnees = TestBed.inject(Donnees);
    await effacerEcoutes();
    await ajouterEcoutes([ecouteTest()]);
    await donnees.charger();
    const fixture = TestBed.createComponent(TopsPage);
    const page = fixture.nativeElement as HTMLElement;
    const etat = async () => {
      await fixture.whenStable();
      return page.querySelector('.copie')!.textContent;
    };
    const cliquer = () => {
      const boutons = [...page.querySelectorAll('button')];
      boutons.find((bouton) => bouton.textContent === 'Copier mon résumé')!.click();
      return etat();
    };

    expect(await etat()).toContain('À coller dans une IA');
    expect(writeText).not.toHaveBeenCalled();
    expect(await cliquer()).toContain('Résumé copié.');
    const texte = writeText.mock.calls[0][0];
    expect(texte).toContain('1. Artiste : 1 écoute, 3 min, 1 titre');

    // Le texte copié ne correspond plus aux filtres.
    donnees.choixPeriode.set({ type: 2024, du: '', au: '' });
    expect(await etat()).toContain('À coller dans une IA');

    writeText.mockRejectedValue(new Error('refus'));
    expect(await cliquer()).toContain('a bloqué la copie');
    expect(page.querySelector('textarea')!.value).toBe(texte);

    donnees.choixPeriode.set({ type: 2020, du: '', au: '' });
    await fixture.whenStable();
    expect(page.querySelector('.copie, textarea')).toBeNull();
  });
});
