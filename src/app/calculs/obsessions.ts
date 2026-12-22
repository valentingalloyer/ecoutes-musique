import type { Ecoute } from '../modele/ecoute';
import { debutEcoute, etendue } from './periode';
import { estComptee } from './tops';

const JOUR = 86_400_000;
const FENETRE = 30 * JOUR;
const MINIMUM = 15;
const RECUL = 90 * JOUR;
const RESTE_MAX = 0.1;

export interface Obsession {
  cle: string;
  titre: string;
  artiste: string;
  /** Première et dernière écoute de la période en boucle. */
  du: number;
  au: number;
  ecoutes: number;
  /** Plus grand nombre d'écoutes en 30 jours. */
  pic: number;
  /** `false` s'il s'est écoulé moins de 90 jours : trop tôt pour conclure. */
  abandonnee: boolean;
}

/** Périodes où un titre atteint 15 écoutes en 30 jours. `dates` est trié. */
function periodesEnBoucle(dates: readonly number[]) {
  const periodes: { debut: number; fin: number; pic: number }[] = [];
  let debut = 0;
  for (let fin = 0; fin < dates.length; fin++) {
    while (dates[fin] - dates[debut] >= FENETRE) debut++;
    const nombre = fin - debut + 1;
    if (nombre < MINIMUM) continue;
    const precedente = periodes.at(-1);
    if (precedente && debut <= precedente.fin) {
      precedente.fin = fin;
      precedente.pic = Math.max(precedente.pic, nombre);
    } else {
      periodes.push({ debut, fin, pic: nombre });
    }
  }
  return periodes;
}

/**
 * Titres écoutés en boucle, puis au plus 10 % du pic dans les 90 jours suivants.
 * Un titre n'apparaît qu'une fois, pour sa période la plus intense.
 */
export function calculerObsessions(ecoutes: readonly Ecoute[], seuilMs: number): Obsession[] {
  const derniere = etendue(ecoutes)?.au ?? 0;
  const titres = new Map<string, { titre: string; artiste: string; dates: number[] }>();
  for (const ecoute of ecoutes) {
    if (!estComptee(ecoute, seuilMs)) continue;
    const { titre, artiste } = ecoute;
    const cle = `${artiste}\n${titre}`;
    let groupe = titres.get(cle);
    if (!groupe) titres.set(cle, (groupe = { titre, artiste, dates: [] }));
    groupe.dates.push(debutEcoute(ecoute));
  }

  const obsessions: Obsession[] = [];
  for (const [cle, { titre, artiste, dates }] of titres) {
    if (dates.length < MINIMUM) continue;
    dates.sort((a, b) => a - b);
    const [meilleure] = periodesEnBoucle(dates)
      .filter(({ fin, pic }) => {
        const limite = dates[fin] + RECUL;
        const suite = dates.filter((date, i) => i > fin && date <= limite).length;
        return suite <= pic * RESTE_MAX;
      })
      .sort((a, b) => b.pic - a.pic);
    if (!meilleure) continue;
    const { debut, fin, pic } = meilleure;
    obsessions.push({
      cle,
      titre,
      artiste,
      du: dates[debut],
      au: dates[fin],
      ecoutes: fin - debut + 1,
      pic,
      abandonnee: derniere >= dates[fin] + RECUL,
    });
  }
  return obsessions.sort((a, b) => b.pic - a.pic || b.au - a.au);
}
