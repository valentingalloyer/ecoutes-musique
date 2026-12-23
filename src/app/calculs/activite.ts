import type { Ecoute } from '../modele/ecoute';
import { debutEcoute, type Periode } from './periode';
import { estComptee } from './tops';

export const MOIS = Array.from({ length: 12 }, (_, mois) =>
  new Intl.DateTimeFormat('fr', { month: 'long' }).format(new Date(2024, mois, 1)),
);
export const SEMAINE = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

export interface Mesure {
  ecoutes: number;
  dureeMs: number;
}

export interface Activite extends Mesure {
  /** Par jour local, clé AAAA-MM-JJ. Seuls les jours avec une écoute y figurent. */
  jours: Map<string, Mesure>;
  /** [jour de semaine, lundi = 0][heure locale]. */
  semaine: Mesure[][];
  /** Écoutes comptées dont la source ne donne pas la durée. */
  sansDuree: number;
}

const mesureVide = (): Mesure => ({ ecoutes: 0, dureeMs: 0 });
const deuxChiffres = (n: number) => String(n).padStart(2, '0');

function cleJour(annee: number, mois: number, jour: number): string {
  return `${annee}-${deuxChiffres(mois + 1)}-${deuxChiffres(jour)}`;
}

/** Range chaque écoute au jour et à l'heure locale de son début. */
export function calculerActivite(
  ecoutes: readonly Ecoute[],
  { du, au }: Periode,
  seuilMs: number,
): Activite {
  const activite: Activite = {
    ...mesureVide(),
    jours: new Map(),
    semaine: Array.from({ length: 7 }, () => Array.from({ length: 24 }, mesureVide)),
    sansDuree: 0,
  };
  for (const ecoute of ecoutes) {
    const debut = debutEcoute(ecoute);
    if (debut < du || debut >= au) continue;
    const date = new Date(debut);
    const cle = cleJour(date.getFullYear(), date.getMonth(), date.getDate());
    let jour = activite.jours.get(cle);
    if (!jour) activite.jours.set(cle, (jour = mesureVide()));

    const compte = estComptee(ecoute, seuilMs) ? 1 : 0;
    const heure = activite.semaine[(date.getDay() + 6) % 7][date.getHours()];
    for (const mesure of [activite, jour, heure]) {
      mesure.ecoutes += compte;
      mesure.dureeMs += ecoute.dureeMs ?? 0;
    }
    if (ecoute.dureeMs === null) activite.sansDuree++;
  }
  return activite;
}

export interface Tranche extends Mesure {
  annee: number;
  /** 0 à 11, ou `null` pour une année entière. */
  mois: number | null;
}

/** Regroupe les jours par mois, ou par année au-delà de 24 mois. Les tranches vides restent. */
export function regrouper(jours: ReadonlyMap<string, Mesure>): Tranche[] {
  if (!jours.size) return [];
  const rangs = [...jours.keys()].map((cle) => +cle.slice(0, 4) * 12 + +cle.slice(5, 7) - 1);
  const premier = rangs.reduce((a, b) => Math.min(a, b));
  const dernier = rangs.reduce((a, b) => Math.max(a, b));
  const pas = dernier - premier >= 24 ? 12 : 1;
  const debut = Math.floor(premier / pas);

  const tranches = Array.from({ length: Math.floor(dernier / pas) - debut + 1 }, (_, i) => {
    const rang = (debut + i) * pas;
    return { ...mesureVide(), annee: Math.floor(rang / 12), mois: pas === 1 ? rang % 12 : null };
  });
  let i = 0;
  for (const mesure of jours.values()) {
    const tranche = tranches[Math.floor(rangs[i++] / pas) - debut];
    tranche.ecoutes += mesure.ecoutes;
    tranche.dureeMs += mesure.dureeMs;
  }
  return tranches;
}

/** « mars 2025 », ou « 2025 » pour une année entière. */
export function nomTranche({ annee, mois }: Tranche): string {
  return mois === null ? String(annee) : `${MOIS[mois]} ${annee}`;
}

export interface MoisCalendrier {
  mois: number;
  /** Cases vides avant le 1er, la semaine commençant le lundi. */
  decalage: number;
  jours: { numero: number; cle: string }[];
}

export function calendrier(annee: number): MoisCalendrier[] {
  return Array.from({ length: 12 }, (_, mois) => ({
    mois,
    decalage: (new Date(annee, mois, 1).getDay() + 6) % 7,
    jours: Array.from({ length: new Date(annee, mois + 1, 0).getDate() }, (_, j) => ({
      numero: j + 1,
      cle: cleJour(annee, mois, j + 1),
    })),
  }));
}

const NIVEAUX = 8;

/**
 * Seuils entre les couleurs d'une carte, de la plus petite à la plus grande valeur non nulle.
 * Ils s'écartent en montant : les petites valeurs restent distinctes malgré un record isolé.
 */
export function calculerSeuils(valeurs: readonly number[]): number[] {
  const distinctes = [...new Set(valeurs)].filter((v) => v > 0).sort((a, b) => a - b);
  if (distinctes.length <= NIVEAUX) return distinctes.slice(0, -1);
  const min = distinctes[0];
  const ecart = distinctes[distinctes.length - 1] - min;
  const seuils = Array.from({ length: NIVEAUX - 1 }, (_, i) =>
    Math.floor(min + ecart * ((i + 1) / NIVEAUX) ** 2),
  );
  return [...new Set(seuils)];
}

/** 0 pour une valeur nulle, puis 1 à 8 selon les seuils. */
export function niveau(valeur: number, seuils: readonly number[]): number {
  return valeur > 0 ? 1 + seuils.filter((seuil) => valeur > seuil).length : 0;
}
