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
    const seuilMs = this.donnees.seuilSecondes() * 1_000;
    const obsessions = calculerObsessions(ecoutes, seuilMs);
    const presque = obsessions.length ? [] : calculerObsessions(ecoutes, seuilMs, 0).slice(0, 5);
    return [
      {
        nom: 'En ce moment',
        note: "En boucle il y a moins de 90 jours : l'avenir dira si vous vous en lassez.",
        lignes: obsessions.filter((o) => !o.abandonnee),
      },
      { nom: 'Abandonnées', note: '', lignes: obsessions.filter((o) => o.abandonnee) },
      {
        nom: 'Presque des obsessions',
        note: "Pas de franche obsession. Voici les titres qui s'en approchent le plus.",
        lignes: presque,
      },
    ].filter((groupe) => groupe.lignes.length);
  });

  constructor() {
    void this.donnees.charger();
  }
}
