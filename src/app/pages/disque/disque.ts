import { Component, computed, input } from '@angular/core';
import type { LigneTop } from '../../calculs/tops';

const SILLONS = 6;
const BORD = 164;
const ETIQUETTE = 60;
/** Le quart en haut à gauche reste vide pour y graver les noms. */
const TOUR_MAX = 0.74;

/** Largeur approchée d'une lettre, mesurée dans la police du site en 13 px. */
function largeurLettre(lettre: string): number {
  if (/[iljtfr .,'’-]/.test(lettre)) return 4.5;
  if (/[MWmw&\p{Lo}]/u.test(lettre)) return 12;
  return /\p{Lu}/u.test(lettre) ? 8.4 : 7.2;
}

/** Coupe un nom à la largeur donnée. */
export function couper(nom: string, largeur: number): string {
  let reste = largeur;
  const lettres = [...nom];
  const trop = lettres.findIndex((lettre) => (reste -= largeurLettre(lettre)) < 0);
  if (trop < 0) return nom;
  return `${lettres
    .slice(0, Math.max(trop - 1, 1))
    .join('')
    .trimEnd()}…`;
}

/** Un sillon par ligne, la première à l'extérieur. La liste voisine dit la même chose. */
@Component({
  selector: 'app-disque',
  templateUrl: './disque.html',
  styleUrl: './disque.css',
})
export class Disque {
  readonly lignes = input.required<readonly LigneTop[]>();
  readonly centre = input.required<string>();
  readonly legende = input.required<string>();

  protected readonly sillons = computed(() => {
    const lignes = this.lignes().slice(0, SILLONS);
    const pas = (BORD - ETIQUETTE) / SILLONS;
    return lignes.map(({ nom, ecoutes }, i) => {
      const rayon = BORD - pas * (i + 0.5);
      const tour = 2 * Math.PI * rayon;
      // Le texte repose sur un cercle un peu plus petit, pour être centré sur le sillon.
      const base = rayon - 4.5;
      return {
        rayon,
        trace: `${(tour * TOUR_MAX * ecoutes) / lignes[0].ecoutes} ${tour}`,
        courbe: `M ${170 - base} 170 A ${base} ${base} 0 0 1 170 ${170 - base}`,
        nom: couper(nom, ((base * Math.PI) / 2) * 0.96),
      };
    });
  });
}
