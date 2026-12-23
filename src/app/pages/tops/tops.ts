import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { formaterDuree } from '../../calculs/duree';
import { ecrireResume } from '../../calculs/resume';
import { calculerTops, type Tops } from '../../calculs/tops';
import { Donnees } from '../../stockage/donnees';
import { Classement } from '../classement/classement';
import { Disque } from '../disque/disque';
import { Filtres } from '../filtres/filtres';

type Categorie = 'artistes' | 'titres' | 'albums';

@Component({
  imports: [Classement, DecimalPipe, Disque, Filtres],
  selector: 'app-tops',
  templateUrl: './tops.html',
  styleUrl: './tops.css',
})
export class TopsPage {
  protected readonly donnees = inject(Donnees);
  protected readonly formaterDuree = formaterDuree;
  protected readonly categories: { id: Categorie; nom: string }[] = [
    { id: 'artistes', nom: 'Artistes' },
    { id: 'titres', nom: 'Titres' },
    { id: 'albums', nom: 'Albums' },
  ];
  protected readonly categorie = signal<Categorie>('artistes');

  protected readonly tops = computed(() => {
    const ecoutes = this.donnees.ecoutes();
    if (!ecoutes) return null;
    return calculerTops(
      ecoutes,
      this.donnees.periode(),
      this.donnees.seuilSecondes() * 1_000,
      this.donnees.rattachements(),
    );
  });

  /** Calculé seulement quand on le copie. */
  protected readonly resume = computed(() =>
    ecrireResume(
      this.donnees.ecoutes()!,
      this.donnees.periode(),
      this.donnees.seuilSecondes() * 1_000,
      this.donnees.rattachements(),
    ),
  );
  /** Changer un filtre l'efface : le texte copié ne correspond plus à la page. */
  protected readonly copie = linkedSignal<Tops | null, 'faite' | 'bloquee' | null>({
    source: this.tops,
    computation: () => null,
  });

  constructor() {
    void this.donnees.charger();
  }

  protected async copierResume(): Promise<void> {
    const resume = this.resume();
    try {
      await navigator.clipboard.writeText(resume);
      this.copie.set('faite');
    } catch {
      this.copie.set('bloquee');
    }
  }
}
