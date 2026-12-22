import { Component, computed, inject, input } from '@angular/core';
import type { ChoixPeriode } from '../../calculs/periode';
import { Donnees } from '../../stockage/donnees';

@Component({
  selector: 'app-filtres',
  templateUrl: './filtres.html',
  styleUrl: './filtres.css',
})
export class Filtres {
  /** À `false` si le calcul a besoin de tout l'historique. */
  readonly avecPeriode = input(true);
  protected readonly donnees = inject(Donnees);
  protected readonly choix = this.donnees.choixPeriode;
  protected readonly annees = computed(() => {
    const etendue = this.donnees.etendue();
    if (!etendue) return [];
    const premiere = new Date(etendue.du).getFullYear();
    const derniere = new Date(etendue.au).getFullYear();
    return Array.from({ length: derniere - premiere + 1 }, (_, i) => derniere - i);
  });

  protected changerType(valeur: string): void {
    const annee = Number(valeur);
    const type = Number.isNaN(annee) ? (valeur as ChoixPeriode['type']) : annee;
    this.choix.update((choix) => ({ ...choix, type }));
  }

  protected changerDate(borne: 'du' | 'au', valeur: string): void {
    this.choix.update((choix) => ({ ...choix, [borne]: valeur }));
  }

  protected changerSeuil(champ: HTMLInputElement): void {
    if (champ.value && champ.validity.valid) this.donnees.changerSeuil(champ.valueAsNumber);
    else champ.value = String(this.donnees.seuilSecondes());
  }
}
