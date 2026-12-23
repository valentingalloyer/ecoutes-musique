import { Component, computed, input } from '@angular/core';

const BORD = 164;
const ETIQUETTE = 74;

/** Disque décoratif : un sillon par valeur, le premier à l'extérieur. La liste voisine dit la même chose. */
@Component({
  selector: 'app-disque',
  templateUrl: './disque.html',
  styleUrl: './disque.css',
})
export class Disque {
  readonly valeurs = input.required<readonly number[]>();
  readonly centre = input.required<string>();
  readonly legende = input.required<string>();

  protected readonly sillons = computed(() => {
    const valeurs = this.valeurs();
    const max = Math.max(...valeurs);
    // Au moins 8 places, pour que les sillons restent fins avec peu de valeurs.
    const pas = (BORD - ETIQUETTE) / Math.max(valeurs.length, 8);
    return valeurs.map((valeur, i) => {
      const rayon = BORD - pas * (i + 0.5);
      const tour = 2 * Math.PI * rayon;
      return { rayon, epaisseur: pas / 2, trace: `${(tour * 0.86 * valeur) / max} ${tour}` };
    });
  });
}
