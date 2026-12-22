import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { formaterDuree } from '../../calculs/duree';
import { calculerTops } from '../../calculs/tops';
import { Donnees } from '../../stockage/donnees';
import { Filtres } from '../filtres/filtres';

type Categorie = 'artistes' | 'titres' | 'albums';

const PAS = 50;

@Component({
  imports: [DecimalPipe, Filtres],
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
  protected readonly limite = signal(PAS);

  protected readonly tops = computed(() => {
    const ecoutes = this.donnees.ecoutes();
    if (!ecoutes) return null;
    return calculerTops(ecoutes, this.donnees.periode(), this.donnees.seuilSecondes() * 1_000);
  });
  protected readonly lignes = computed(() => this.tops()?.[this.categorie()] ?? []);
  protected readonly visibles = computed(() => this.lignes().slice(0, this.limite()));

  constructor() {
    void this.donnees.charger();
  }

  protected choisir(categorie: Categorie): void {
    this.categorie.set(categorie);
    this.limite.set(PAS);
  }

  protected afficherPlus(): void {
    this.limite.update((limite) => limite + PAS);
  }
}
