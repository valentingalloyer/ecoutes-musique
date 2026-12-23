import { DecimalPipe } from '@angular/common';
import { Component, computed, input, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formaterDuree } from '../../calculs/duree';
import type { LigneTop } from '../../calculs/tops';

const PAS = 50;
const NOMBRE = new Intl.NumberFormat('fr');
const COULEURS = 5;
/** Part des écoutes, en %, sous laquelle une bande serait illisible. */
const PART_MIN = 1;

/** Une bande par titre, large selon ses écoutes. Les titres trop minces finissent en gris, d'un bloc. */
export function dessinerBarre(titres: readonly LigneTop[], total: number): string {
  let fin = 0;
  const bandes: string[] = [];
  for (const [i, { ecoutes }] of titres.entries()) {
    const debut = fin;
    const part = (100 * ecoutes) / total;
    if (i >= COULEURS && part < PART_MIN) {
      bandes.push(`var(--titre-autre) ${debut}% 100%`);
      break;
    }
    fin += part;
    // La séparation rétrécit avec la bande, pour ne jamais la cacher.
    const bord = `calc(${fin}% - min(1px, ${part / 4}%))`;
    bandes.push(
      `var(--titre-${(i % COULEURS) + 1}) ${debut}% ${bord}`,
      `var(--titre-fond) ${bord} ${fin}%`,
    );
  }
  return `linear-gradient(to right, ${bandes.join(', ')})`;
}

/** Titre situé à cette position de la barre, de 0 à 1. */
export function titreEn(titres: readonly LigneTop[], total: number, position: number): LigneTop {
  let reste = position * total;
  return titres.find(({ ecoutes }) => (reste -= ecoutes) < 0) ?? titres[titres.length - 1];
}

/** Liste classée. Une ligne d'artiste mène à sa fiche. Le contenu projeté s'affiche si elle est vide. */
@Component({
  imports: [DecimalPipe, RouterLink],
  selector: 'app-classement',
  templateUrl: './classement.html',
  styleUrl: './classement.css',
})
export class Classement {
  readonly lignes = input.required<readonly LigneTop[]>();
  /** Artiste déjà nommé par la page, à ne pas répéter sur chaque ligne. */
  readonly artistePage = input<string>();
  protected readonly limite = linkedSignal({ source: this.lignes, computation: () => PAS });
  protected readonly visibles = computed(() =>
    this.lignes()
      .slice(0, this.limite())
      .map((ligne) => ({
        ligne,
        barre: ligne.titres && dessinerBarre(ligne.titres, ligne.ecoutes),
      })),
  );
  /** Titre montré du doigt dans la barre d'un artiste. */
  protected readonly vise = signal<{ ligne: LigneTop; titre: LigneTop } | null>(null);

  protected viser(evenement: PointerEvent, ligne: LigneTop): void {
    const { left, width } = (evenement.currentTarget as HTMLElement).getBoundingClientRect();
    const titre = titreEn(ligne.titres!, ligne.ecoutes, (evenement.clientX - left) / width);
    if (this.vise()?.titre !== titre) this.vise.set({ ligne, titre });
  }

  /** Au doigt, le titre reste affiché une fois le doigt levé. */
  protected quitter(evenement: PointerEvent): void {
    if (evenement.pointerType === 'mouse') this.vise.set(null);
  }

  protected detail(ligne: LigneTop): string {
    const vise = this.vise();
    if (vise?.ligne === ligne) {
      const { nom, ecoutes } = vise.titre;
      return `${nom}, ${NOMBRE.format(ecoutes)} ${ecoutes > 1 ? 'écoutes' : 'écoute'}`;
    }
    const { artiste, titres, dureeMs } = ligne;
    return [
      artiste !== this.artistePage() && artiste,
      titres && `${NOMBRE.format(titres.length)} ${titres.length > 1 ? 'titres' : 'titre'}`,
      dureeMs && formaterDuree(dureeMs),
    ]
      .filter(Boolean)
      .join(', ');
  }

  protected afficherPlus(): void {
    this.limite.update((limite) => limite + PAS);
  }
}
