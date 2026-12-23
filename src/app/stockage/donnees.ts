import { computed, Injectable, signal } from '@angular/core';
import { calculerPeriode, etendue, type ChoixPeriode } from '../calculs/periode';
import {
  lireRattachements,
  nomCompte,
  rattacher,
  type Rattachements,
} from '../calculs/rattachements';
import { trouverVariantes } from '../calculs/variantes';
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
  /**
   * `null` tant que les écoutes ne sont pas chargées. Chaque artiste y a une seule écriture ;
   * les écoutes enregistrées gardent la leur.
   */
  readonly ecoutes = signal<readonly Ecoute[] | null>(null);
  readonly erreur = signal(false);
  readonly seuilSecondes = signal(lireSeuil());
  private readonly variantes = signal<ReadonlyMap<string, string>>(new Map());
  private readonly rattachementsChoisis = signal(lireRattachements(lireReglage(CLE_RATTACHEMENTS)));
  /** L'écriture retenue peut changer après un import : les noms choisis la suivent. */
  readonly rattachements = computed(() => {
    const variantes = this.variantes();
    let suite: Rattachements = new Map();
    for (const [groupe, artiste] of this.rattachementsChoisis()) {
      suite = rattacher(suite, nomCompte(groupe, variantes), nomCompte(artiste, variantes));
    }
    return suite;
  });
  readonly choixPeriode = signal<ChoixPeriode>({ type: 'tout', du: '', au: '' });

  readonly etendue = computed(() => etendue(this.ecoutes() ?? []));
  readonly periode = computed(() =>
    calculerPeriode(this.choixPeriode(), this.etendue()?.au ?? Date.now()),
  );

  async charger(): Promise<void> {
    if (this.ecoutes()) return;
    this.erreur.set(false);
    try {
      const ecoutes = await lireEcoutes();
      const variantes = trouverVariantes(ecoutes);
      this.variantes.set(variantes);
      this.ecoutes.set(
        ecoutes.map((e) =>
          variantes.has(e.artiste) ? { ...e, artiste: nomCompte(e.artiste, variantes) } : e,
        ),
      );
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
    this.rattachementsChoisis.set(rattachements);
    ecrireReglage(CLE_RATTACHEMENTS, JSON.stringify([...rattachements]));
  }
}
