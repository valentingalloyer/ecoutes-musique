import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { formaterDuree } from '../../calculs/duree';
import { calculerTops } from '../../calculs/tops';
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

  protected readonly sillons = computed(() =>
    (this.tops()?.[this.categorie()] ?? []).slice(0, 8).map((ligne) => ligne.ecoutes),
  );

  constructor() {
    void this.donnees.charger();
  }
}
