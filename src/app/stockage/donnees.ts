import { computed, Injectable, signal } from '@angular/core';
import { calculerPeriode, etendue, type ChoixPeriode } from '../calculs/periode';
import { lireRattachements, type Rattachements } from '../calculs/rattachements';
import type { Ecoute } from '../modele/ecoute';
import { lireEcoutes } from './stockage';

const CLE_SEUIL = 'seuil-secondes';
const CLE_RATTACHEMENTS = 'rattachements';
const SEUIL_DEFAUT = 30;

function lireReglage(cle: string): string | null {
  try {
    return localStorage.getItem(cle);
  } catch {
    return null;
  }
}

function ecrireReglage(cle: string, valeur: string): void {
  try {
    localStorage.setItem(cle, valeur);
  } catch {
    // Réglage simplement perdu à la fermeture si le navigateur bloque le stockage.
  }
}

function lireSeuil(): number {
  const seuil = Number.parseInt(lireReglage(CLE_SEUIL) ?? '', 10);
  return seuil >= 0 ? seuil : SEUIL_DEFAUT;
}

/** Écoutes chargées en mémoire et filtres, communs à toutes les pages. */
@Injectable({ providedIn: 'root' })
export class Donnees {
  /** `null` tant que les écoutes ne sont pas chargées. */
  readonly ecoutes = signal<readonly Ecoute[] | null>(null);
  readonly erreur = signal(false);
  readonly seuilSecondes = signal(lireSeuil());
  readonly rattachements = signal(lireRattachements(lireReglage(CLE_RATTACHEMENTS)));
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
    ecrireReglage(CLE_SEUIL, String(secondes));
  }

  changerRattachements(rattachements: Rattachements): void {
    this.rattachements.set(rattachements);
    ecrireReglage(CLE_RATTACHEMENTS, JSON.stringify([...rattachements]));
  }
}
