import { computed, Injectable, signal } from '@angular/core';
import { calculerPeriode, etendue, type ChoixPeriode } from '../calculs/periode';
import {
  lireRattachements,
  nomCompte,
  renommer,
  type Rattachements,
} from '../calculs/rattachements';
import { reunirTitres, trouverVariantes } from '../calculs/variantes';
import type { Ecoute } from '../modele/ecoute';
import { lireEcoutes } from './stockage';

const CLE_SEUIL = 'seuil-secondes';
const CLE_FUSIONS = 'fusions';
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
  /** Telles qu'enregistrées. `null` tant qu'elles ne sont pas chargées. */
  private readonly lues = signal<readonly Ecoute[] | null>(null);
  readonly erreur = signal(false);
  readonly seuilSecondes = signal(lireSeuil());
  private readonly variantes = computed(() => trouverVariantes(this.lues() ?? []));
  private readonly fusionsChoisies = signal(lireRattachements(lireReglage(CLE_FUSIONS)));
  private readonly rattachementsChoisis = signal(lireRattachements(lireReglage(CLE_RATTACHEMENTS)));
  /** L'écriture retenue peut changer après un import : les noms choisis la suivent. */
  readonly fusions = computed(() => renommer(this.fusionsChoisies(), this.variantes()));
  readonly rattachements = computed(() =>
    renommer(renommer(this.rattachementsChoisis(), this.variantes()), this.fusions()),
  );
  /** `null` tant qu'elles ne sont pas chargées. Chaque artiste et chaque titre y a un seul nom. */
  readonly ecoutes = computed<readonly Ecoute[] | null>(() => {
    const lues = this.lues();
    if (!lues) return null;
    const variantes = this.variantes();
    const fusions = this.fusions();
    const nommees = lues.map((e) => {
      const artiste = nomCompte(nomCompte(e.artiste, variantes), fusions);
      return artiste === e.artiste ? e : { ...e, artiste };
    });
    return reunirTitres(nommees, fusions);
  });
  readonly choixPeriode = signal<ChoixPeriode>({ type: 'tout', du: '', au: '' });

  readonly etendue = computed(() => etendue(this.ecoutes() ?? []));
  readonly periode = computed(() =>
    calculerPeriode(this.choixPeriode(), this.etendue()?.au ?? Date.now()),
  );

  async charger(): Promise<void> {
    if (this.lues()) return;
    this.erreur.set(false);
    try {
      this.lues.set(await lireEcoutes());
    } catch {
      this.erreur.set(true);
    }
  }

  /** À appeler quand les écoutes enregistrées changent. */
  invalider(): void {
    this.lues.set(null);
    this.choixPeriode.set({ type: 'tout', du: '', au: '' });
  }

  changerSeuil(secondes: number): void {
    this.seuilSecondes.set(secondes);
    ecrireReglage(CLE_SEUIL, String(secondes));
  }

  changerFusions(fusions: Rattachements): void {
    this.fusionsChoisies.set(fusions);
    ecrireReglage(CLE_FUSIONS, JSON.stringify([...fusions]));
  }

  changerRattachements(rattachements: Rattachements): void {
    this.rattachementsChoisis.set(rattachements);
    ecrireReglage(CLE_RATTACHEMENTS, JSON.stringify([...rattachements]));
  }
}
