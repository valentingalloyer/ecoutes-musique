import 'fake-indexeddb/auto';
import { TestBed } from '@angular/core/testing';
import { ecouteTest } from '../../calculs/ecoute-test';
import { ajouterEcoutes } from '../../stockage/stockage';
import { Donnees } from '../../stockage/donnees';
import { Temps } from './temps';

describe('Temps', () => {
  it('parcourt le calendrier et la carte horaire avec les flèches', async () => {
    await ajouterEcoutes([ecouteTest()]);
    const fixture = TestBed.createComponent(Temps);
    const page = fixture.nativeElement as HTMLElement;
    document.body.append(page);
    await TestBed.inject(Donnees).charger();
    await fixture.whenStable();

    const appuyer = async (...touches: string[]) => {
      for (const key of touches) {
        document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      }
      await fixture.whenStable();
      return [...page.querySelectorAll('.detail')].map((detail) => detail.textContent);
    };

    page.querySelector<HTMLElement>('.calendrier')!.focus();
    expect((await appuyer('ArrowDown'))[0]).toContain('lundi 1 janvier 2024');
    expect((await appuyer('ArrowDown', 'ArrowRight'))[0]).toContain('mardi 9 janvier 2024');
    expect((await appuyer('ArrowUp', 'ArrowLeft', 'ArrowLeft'))[0]).toContain('lundi 1 janvier');

    page.querySelector('table')!.focus();
    const [jour, heure] = await appuyer('ArrowRight', 'ArrowRight', 'ArrowDown');
    expect(jour).toContain('Survolez');
    expect(heure).toContain('mardi, 1 h à 2 h');
    page.remove();
  });
});
