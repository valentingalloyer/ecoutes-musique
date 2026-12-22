import type { Ecoute } from '../modele/ecoute';

/** Intervalle [du, au[ en millisecondes. */
export interface Periode {
  du: number;
  au: number;
}

/** Ce que l'utilisateur a choisi. `du` et `au` (AAAA-MM-JJ, inclus) ne servent qu'à `perso`. */
export interface ChoixPeriode {
  type: 'tout' | '12-mois' | 'perso' | number;
  du: string;
  au: string;
}

export function debutEcoute(ecoute: Ecoute): number {
  return ecoute.fin - (ecoute.dureeMs ?? 0);
}

/** Début de la première et de la dernière écoute, ou `null` sans écoute. */
export function etendue(ecoutes: readonly Ecoute[]): Periode | null {
  if (!ecoutes.length) return null;
  let du = Infinity;
  let au = -Infinity;
  for (const ecoute of ecoutes) {
    const debut = debutEcoute(ecoute);
    if (debut < du) du = debut;
    if (debut > au) au = debut;
  }
  return { du, au };
}

/** Traduit un choix en dates, dans le fuseau de l'appareil. */
export function calculerPeriode(choix: ChoixPeriode, derniere: number): Periode {
  if (choix.type === '12-mois') {
    const du = new Date(derniere);
    du.setFullYear(du.getFullYear() - 1);
    return { du: du.getTime(), au: Infinity };
  }
  if (typeof choix.type === 'number') {
    return {
      du: new Date(choix.type, 0, 1).getTime(),
      au: new Date(choix.type + 1, 0, 1).getTime(),
    };
  }
  const periode = { du: -Infinity, au: Infinity };
  if (choix.type === 'perso') {
    if (choix.du) periode.du = new Date(`${choix.du}T00:00`).getTime();
    if (choix.au) {
      const lendemain = new Date(`${choix.au}T00:00`);
      lendemain.setDate(lendemain.getDate() + 1);
      periode.au = lendemain.getTime();
    }
  }
  return periode;
}
