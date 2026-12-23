import type { Ecoute } from '../modele/ecoute';
import { calculerActivite, nomTranche, regrouper, SEMAINE, type Mesure } from './activite';
import { decrire } from './duree';
import { calculerObsessions } from './obsessions';
import { calculerOublies } from './oublies';
import { etendue, type Periode } from './periode';
import type { Rattachements } from './rattachements';
import { calculerTops } from './tops';

const NOMBRE = new Intl.NumberFormat('fr');
const PART = new Intl.NumberFormat('fr', { style: 'percent' });
const DATE = new Intl.DateTimeFormat('fr', { dateStyle: 'long' });

/** Liste numérotée, coupée à `max` lignes. Rien du tout si elle est vide. */
function section<T>(
  titre: string,
  lignes: readonly T[],
  max: number,
  ecrire: (ligne: T) => string,
): string[] {
  if (!lignes.length) return [];
  return [
    '',
    `## ${titre} (${NOMBRE.format(lignes.length)} en tout)`,
    ...lignes.slice(0, max).map((ligne, i) => `${i + 1}. ${ecrire(ligne)}`),
  ];
}

/**
 * Texte à coller dans une IA, qui finit là où l'on écrit sa question. La période doit contenir au
 * moins une écoute. Obsessions et oubliés couvrent tout l'historique, comme sur leurs pages.
 */
export function ecrireResume(
  ecoutes: readonly Ecoute[],
  periode: Periode,
  seuilMs: number,
  rattachements: Rattachements = new Map(),
): string {
  const tops = calculerTops(ecoutes, periode, seuilMs, rattachements);
  const { jours, semaine, sansDuree } = calculerActivite(ecoutes, periode, seuilMs);
  const tranches = regrouper(jours);
  const { du, au } = etendue(ecoutes)!;
  const total = (mesures: readonly Mesure[]) =>
    NOMBRE.format(mesures.reduce((somme, mesure) => somme + mesure.ecoutes, 0));

  return [
    "Voici le résumé de mes écoutes musicales. Appuie-toi dessus pour répondre à ma question. S'il manque une information sur mes écoutes, dis-le au lieu de l'inventer.",
    '',
    `Période : ${DATE.formatRange(Math.max(du, periode.du), Math.min(au, periode.au - 1))}`,
    `Total : ${decrire(tops)}`,
    `Jours avec musique : ${NOMBRE.format(jours.size)}`,
    `Une écoute compte à partir de ${seuilMs / 1_000} s.`,
    ...(sansDuree
      ? [
          `Durée inconnue pour ${decrire({ ecoutes: sansDuree, dureeMs: 0 })} : YouTube Music ne la fournit pas.`,
        ]
      : []),
    ...Array.from(
      rattachements,
      ([groupe, artiste]) => `${groupe} compte comme ${artiste} dans les artistes.`,
    ),
    '',
    `Écoutes par ${tranches[0].mois === null ? 'an' : 'mois'} : ${tranches.map((t) => `${nomTranche(t)} (${decrire(t)})`).join(', ')}`,
    `Écoutes par jour de la semaine : ${semaine.map((heures, jour) => `${SEMAINE[jour]} (${total(heures)})`).join(', ')}`,
    `Écoutes par heure : ${semaine[0].map((_, h) => `${h} h (${total(semaine.map((heures) => heures[h]))})`).join(', ')}`,
    ...section('Artistes les plus écoutés', tops.artistes, 50, (a) => {
      const titres = a.titres!.length;
      return `${a.nom} : ${decrire(a)}, ${NOMBRE.format(titres)} ${titres > 1 ? 'titres' : 'titre'}`;
    }),
    ...section(
      'Titres les plus écoutés',
      tops.titres,
      50,
      (t) => `${t.nom} – ${t.artiste} : ${decrire(t)}`,
    ),
    ...section(
      'Albums les plus écoutés',
      tops.albums,
      20,
      (a) => `${a.nom} – ${a.artiste} : ${decrire(a)}`,
    ),
    ...section(
      "Obsessions, des titres passés en boucle puis délaissés, sur tout l'historique",
      calculerObsessions(ecoutes, seuilMs),
      20,
      (o) =>
        `${o.titre} – ${o.artiste} : ${NOMBRE.format(o.ecoutes)} écoutes, ${DATE.formatRange(o.du, o.au)}, ${PART.format(o.part)} de mes écoutes sur 30 jours${o.abandonnee ? '' : ', en ce moment'}`,
    ),
    ...section(
      "Artistes oubliés, très écoutés mais plus du tout depuis 12 mois, sur tout l'historique",
      calculerOublies(ecoutes, seuilMs, rattachements).artistes,
      20,
      (a) =>
        `${a.artiste} : ${NOMBRE.format(a.ecoutes)} écoutes, la dernière le ${DATE.format(a.derniere)}`,
    ),
    '',
    'Ma question : ',
  ].join('\n');
}
