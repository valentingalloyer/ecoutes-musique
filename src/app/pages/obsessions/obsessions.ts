import { DecimalPipe, PercentPipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { calculerObsessions } from '../../calculs/obsessions';
import { Donnees } from '../../stockage/donnees';
import { Filtres } from '../filtres/filtres';

@Component({
  imports: [DecimalPipe, Filtres, PercentPipe],
  selector: 'app-obsessions',
  templateUrl: './obsessions.html',
})
export class Obsessions {
  protected readonly DATES = new Intl.DateTimeFormat('fr', { dateStyle: 'medium' });
  protected readonly donnees = inject(Donnees);
  protected readonly groupes = computed(() => {
    const ecoutes = this.donnees.ecoutes();
    if (!ecoutes) return null;
    const obsessions = calculerObsessions(ecoutes, this.donnees.seuilSecondes() * 1_000);
    return [
      { nom: 'En ce moment', lignes: obsessions.filter((o) => !o.abandonnee) },
      { nom: 'Abandonnées', lignes: obsessions.filter((o) => o.abandonnee) },
    ].filter((groupe) => groupe.lignes.length);
  });

  constructor() {
    void this.donnees.charger();
  }
}
