import type { Ecoute } from '../modele/ecoute';
import { debutEcoute, etendue } from './periode';
import { estComptee } from './tops';

const JOUR = 86_400_000;
const FENETRE = 30 * JOUR;
/** Part des écoutes de la fenêtre à partir de laquelle un titre tourne en boucle. */
const PART_MIN = 0.03;
/** Évite qu'une poignée d'écoutes suffise pendant un mois calme. */
const MINIMUM = 5;
const RECUL = 90 * JOUR;

export interface Obsession {
  cle: string;
  titre: string;
  artiste: string;
  /** Première et dernière écoute de la période en boucle. */
  du: number;
  au: number;
  ecoutes: number;
  /** Plus grande part des écoutes sur 30 jours, entre 0 et 1. */
  part: number;
  /** `false` s'il s'est écoulé moins de 90 jours : trop tôt pour conclure. */
  abandonnee: boolean;
}

/** Nombre de dates jusqu'à `limite` comprise. `dates` est trié. */
function compterJusqua(dates: readonly number[], limite: number): number {
  let bas = 0;
  let haut = dates.length;
  while (bas < haut) {
    const milieu = (bas + haut) >> 1;
    if (dates[milieu] <= limite) bas = milieu + 1;
    else haut = milieu;
  }
  return bas;
}

/** Périodes où un titre occupe assez des écoutes sur 30 jours. `dates` et `toutes` sont triés. */
function periodesEnBoucle(dates: readonly number[], toutes: readonly number[], partMin: number) {
  const periodes: { debut: number; fin: number; pic: number; part: number }[] = [];
  let debut = 0;
  for (let fin = 0; fin < dates.length; fin++) {
    while (dates[fin] - dates[debut] >= FENETRE) debut++;
    const nombre = fin - debut + 1;
    if (nombre < MINIMUM) continue;
    // Au tout début de l'historique, on compare quand même à 30 jours entiers.
    const jusqua = Math.max(dates[fin], toutes[0] + FENETRE);
    const total = compterJusqua(toutes, jusqua) - compterJusqua(toutes, dates[fin] - FENETRE);
    const part = nombre / total;
    if (part < partMin) continue;
    const precedente = periodes.at(-1);
    if (precedente && debut <= precedente.fin) {
      precedente.fin = fin;
      precedente.pic = Math.max(precedente.pic, nombre);
      precedente.part = Math.max(precedente.part, part);
    } else {
      periodes.push({ debut, fin, pic: nombre, part });
    }
  }
  return periodes;
}

/**
 * Titres qui occupent au moins 3 % des écoutes sur 30 jours, puis sont au moins trois fois moins
 * écoutés : dans les 90 jours suivants, pas plus d'écoutes en tout que pendant les 30 jours du pic.
 * Un titre n'apparaît qu'une fois, pour sa période la plus intense.
 */
export function calculerObsessions(
  ecoutes: readonly Ecoute[],
  seuilMs: number,
  partMin = PART_MIN,
): Obsession[] {
  const derniere = etendue(ecoutes)?.au ?? 0;
  const toutes: number[] = [];
  const titres = new Map<string, { titre: string; artiste: string; dates: number[] }>();
  for (const ecoute of ecoutes) {
    if (!estComptee(ecoute, seuilMs)) continue;
    const { titre, artiste } = ecoute;
    const cle = `${artiste}\n${titre}`;
    let groupe = titres.get(cle);
    if (!groupe) titres.set(cle, (groupe = { titre, artiste, dates: [] }));
    const debut = debutEcoute(ecoute);
    groupe.dates.push(debut);
    toutes.push(debut);
  }
  toutes.sort((a, b) => a - b);

  const obsessions: Obsession[] = [];
  for (const [cle, { titre, artiste, dates }] of titres) {
    if (dates.length < MINIMUM) continue;
    dates.sort((a, b) => a - b);
    const [meilleure] = periodesEnBoucle(dates, toutes, partMin)
      .filter(({ fin, pic }) => {
        const limite = dates[fin] + RECUL;
        const suite = dates.filter((date, i) => i > fin && date <= limite).length;
        return suite <= pic;
      })
      .sort((a, b) => b.part - a.part);
    if (!meilleure) continue;
    const { debut, fin, part } = meilleure;
    obsessions.push({
      cle,
      titre,
      artiste,
      du: dates[debut],
      au: dates[fin],
      ecoutes: fin - debut + 1,
      part,
      abandonnee: derniere >= dates[fin] + RECUL,
    });
  }
  return obsessions.sort((a, b) => b.part - a.part || b.au - a.au);
}
