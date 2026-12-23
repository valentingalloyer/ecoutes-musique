import { DecimalPipe } from '@angular/common';
import { Component, computed, input, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formaterDuree } from '../../calculs/duree';
import type { LigneTop } from '../../calculs/tops';

const PAS = 50;
const NOMBRE = new Intl.NumberFormat('fr');

/** Liste classée. Une ligne d'artiste mène à sa fiche. Le contenu projeté s'affiche si elle est vide. */
@Component({
  imports: [DecimalPipe, RouterLink],
  selector: 'app-classement',
  templateUrl: './classement.html',
})
export class Classement {
  readonly lignes = input.required<readonly LigneTop[]>();
  /** Artiste déjà nommé par la page, à ne pas répéter sur chaque ligne. */
  readonly artistePage = input<string>();
  protected readonly limite = linkedSignal({ source: this.lignes, computation: () => PAS });
  protected readonly visibles = computed(() => this.lignes().slice(0, this.limite()));

  protected detail({ artiste, nbTitres, dureeMs }: LigneTop): string {
    return [
      artiste !== this.artistePage() && artiste,
      nbTitres && `${NOMBRE.format(nbTitres)} ${nbTitres > 1 ? 'titres' : 'titre'}`,
      dureeMs && formaterDuree(dureeMs),
    ]
      .filter(Boolean)
      .join(', ');
  }

  protected afficherPlus(): void {
    this.limite.update((limite) => limite + PAS);
  }
}
