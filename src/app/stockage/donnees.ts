import { computed, Injectable, signal } from '@angular/core';
import { calculerPeriode, etendue, type ChoixPeriode } from '../calculs/periode';
import type { Ecoute } from '../modele/ecoute';
import { lireEcoutes } from './stockage';

const CLE_SEUIL = 'seuil-secondes';
const SEUIL_DEFAUT = 30;

function lireSeuil(): number {
  try {
    const seuil = Number.parseInt(localStorage.getItem(CLE_SEUIL) ?? '', 10);
    return seuil >= 0 ? seuil : SEUIL_DEFAUT;
  } catch {
    return SEUIL_DEFAUT;
  }
}

/** Écoutes chargées en mémoire et filtres, communs à toutes les pages. */
@Injectable({ providedIn: 'root' })
export class Donnees {
  /** `null` tant que les écoutes ne sont pas chargées. */
  readonly ecoutes = signal<readonly Ecoute[] | null>(null);
  readonly erreur = signal(false);
  readonly seuilSecondes = signal(lireSeuil());
  readonly choixPeriode = signal<ChoixPeriode>({ type: 'tout', du: '', au: '' });

  readonly etendue = computed(() => etendue(this.ecoutes() ?? []));
  readonly periode = computed(() =>
    calculerPeriode(this.choixPeriode(), this.etendue()?.au ?? Date.now()),
  );

  async charger(): Promise<void> {
    if (this.ecoutes()) return;
    this.erreur.set(false);
    try {
      this.ecoutes.set(await lireEcoutes());
    } catch {
      this.erreur.set(true);
    }
  }

  /** À appeler quand les écoutes enregistrées changent. */
  invalider(): void {
    this.ecoutes.set(null);
    this.choixPeriode.set({ type: 'tout', du: '', au: '' });
  }

  changerSeuil(secondes: number): void {
    this.seuilSecondes.set(secondes);
    try {
      localStorage.setItem(CLE_SEUIL, String(secondes));
    } catch {
      // Réglage simplement perdu à la fermeture si le navigateur bloque le stockage.
    }
  }
}
