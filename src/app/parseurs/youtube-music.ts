import { ARTISTE_INCONNU, type Ecoute } from '../modele/ecoute';
import { ErreurFormat, type ResultatParseur } from './resultat';

/** Ligne de l'historique, commune aux formats JSON et HTML. */
interface LigneYoutube {
  service: string;
  titre: string;
  lien: string;
  chaine: string;
  /** Millisecondes UTC, `NaN` si la date est illisible. */
  date: number;
}

const texte = (v: unknown): string => (typeof v === 'string' ? v : '');

function convertir(lignes: Iterable<LigneYoutube>): ResultatParseur {
  const ecoutes: Ecoute[] = [];
  const ecartees = { nonMusicales: 0, sansTitre: 0, illisibles: 0 };

  for (const { service, titre, lien, chaine, date } of lignes) {
    // L'historique mélange YouTube Music et les vidéos YouTube ordinaires.
    if (service !== 'YouTube Music' && !lien.startsWith('https://music.youtube.com/')) {
      ecartees.nonMusicales++;
      continue;
    }
    // Chaînes générées par YouTube : « Artiste - Topic ».
    const nom = chaine.replace(/\s+-\s+(Topic|Thème)$/, '').trim();
    // « Release - Topic » : chaîne fourre-tout, YouTube n'y indique pas l'artiste.
    const artiste = nom === 'Release' && nom !== chaine ? ARTISTE_INCONNU : nom;
    // Un titre supprimé n'a plus que son adresse.
    if (!titre || /^https?:/.test(titre) || !artiste) {
      ecartees.sansTitre++;
      continue;
    }
    if (Number.isNaN(date)) {
      ecartees.illisibles++;
      continue;
    }
    // Le HTML s'arrête à la seconde : même précision en JSON, pour éviter les doublons.
    const fin = Math.floor(date / 1_000) * 1_000;
    const video = /[?&]v=([\w-]+)/.exec(lien)?.[1];
    ecoutes.push({
      id: ['youtube-music', fin, video ?? `${artiste}|${titre}`].join('|'),
      source: 'youtube-music',
      fin,
      dureeMs: null,
      titre,
      artiste,
      album: null,
      uri: video ? `youtube:${video}` : null,
      raisonDebut: null,
      raisonFin: null,
      aleatoire: null,
      passee: null,
      horsLigne: null,
    });
  }
  return { ecoutes, ...ecartees };
}

/** Lit watch-history.json (export Google Takeout). */
export function parserYoutubeJson(contenu: string): ResultatParseur {
  let lignes: unknown;
  try {
    lignes = JSON.parse(contenu);
  } catch {
    throw new ErreurFormat('Ce fichier est abîmé ou incomplet.');
  }
  if (!Array.isArray(lignes)) {
    throw new ErreurFormat("Ce fichier n'est pas un historique YouTube.");
  }
  return convertir(
    lignes.map((brute: unknown) => {
      const ligne = (brute ?? {}) as Record<string, unknown>;
      const sousTitres = ligne['subtitles'];
      const chaine: unknown = Array.isArray(sousTitres) ? sousTitres[0]?.name : '';
      const date = texte(ligne['time']);
      return {
        service: texte(ligne['header']),
        // Le titre est précédé de l'action, dans la langue du compte.
        titre: texte(ligne['title'])
          .replace(/^(Watched|Listened to|Vous avez (regardé|écouté|visionné))\s+/, '')
          .trim(),
        lien: texte(ligne['titleUrl']),
        chaine: texte(chaine),
        date: date.endsWith('Z') ? Date.parse(date) : NaN,
      };
    }),
  );
}

const ENTITES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ' };

/** Texte brut d'un fragment HTML. DOMParser n'existe pas dans un Web Worker. */
function texteHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, '')
    .replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (entite, dec, hexa, nom) => {
      const code = dec ? Number(dec) : hexa ? parseInt(hexa, 16) : NaN;
      if (code <= 0x10ffff) return String.fromCodePoint(code);
      return ENTITES[nom] ?? entite;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

function* lignesHtml(contenu: string): Generator<LigneYoutube> {
  const separateur = 'class="outer-cell';
  let debut = contenu.indexOf(separateur);
  while (debut !== -1) {
    const suivant = contenu.indexOf(separateur, debut + separateur.length);
    const bloc = contenu.slice(debut, suivant === -1 ? undefined : suivant);
    debut = suivant;

    const service = /mdl-typography--title[^>]*>([^<]*)/.exec(bloc)?.[1] ?? '';
    const corps = /mdl-typography--body-1[^>]*>([\s\S]*?)<\/div>/.exec(bloc)?.[1] ?? '';
    const liens = [...corps.matchAll(/<a\s[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)];
    const segments = corps.split(/<br\s*\/?>/).map(texteHtml);
    yield {
      service: texteHtml(service),
      lien: texteHtml(liens[0]?.[1] ?? ''),
      titre: texteHtml(liens[0]?.[2] ?? ''),
      chaine: texteHtml(liens[1]?.[2] ?? ''),
      date: lireDateTakeout(segments.filter(Boolean).at(-1) ?? ''),
    };
  }
}

/** Lit watch-history.html (export Google Takeout). */
export function parserYoutubeHtml(contenu: string): ResultatParseur {
  if (!contenu.includes('class="outer-cell')) {
    throw new ErreurFormat("Ce fichier n'est pas un historique YouTube.");
  }
  return convertir(lignesHtml(contenu));
}

/** Débuts de mois sans accent, en français et en anglais. */
const MOIS: [string, number][] = [
  ['jan', 0],
  ['fev', 1],
  ['feb', 1],
  ['mar', 2],
  ['avr', 3],
  ['apr', 3],
  ['mai', 4],
  ['may', 4],
  ['juin', 5],
  ['jun', 5],
  ['juil', 6],
  ['jul', 6],
  ['aou', 7],
  ['aug', 7],
  ['sep', 8],
  ['oct', 9],
  ['nov', 10],
  ['dec', 11],
];

/** Décalage des fuseaux courants, en heures. */
const FUSEAUX: Record<string, number> = {
  UTC: 0,
  GMT: 0,
  WET: 0,
  WEST: 1,
  BST: 1,
  CET: 1,
  CEST: 2,
  EET: 2,
  EEST: 3,
  EST: -5,
  EDT: -4,
  CST: -6,
  CDT: -5,
  MST: -7,
  MDT: -6,
  PST: -8,
  PDT: -7,
};

function lireFuseau(nom: string): number {
  const decalage = /^(?:UTC|GMT)([+−-])(\d{1,2})(?::?(\d{2}))?$/.exec(nom);
  if (!decalage) return FUSEAUX[nom] ?? NaN;
  const heures = Number(decalage[2]) + Number(decalage[3] ?? 0) / 60;
  return decalage[1] === '+' ? heures : -heures;
}

/**
 * Lit « 5 janv. 2023, 18:22:31 CET » ou « Jan 5, 2023, 6:22:31 PM CET ».
 * Renvoie `NaN` plutôt qu'une date devinée si le mois ou le fuseau est inconnu.
 */
export function lireDateTakeout(date: string): number {
  const heure = /(\d{1,2}):(\d{2}):(\d{2})\s*([AP]M)?\s*(\S+)$/i.exec(date);
  const jourMois = /^(\d{1,2})(?:er)?\s+(\p{L}+)\.?,?\s+(\d{4})/u.exec(date);
  const moisJour = /^(\p{L}+)\.?\s+(\d{1,2}),?\s+(\d{4})/u.exec(date);
  if (!heure || !(jourMois || moisJour)) return NaN;
  const [jour, nomMois, annee] = jourMois
    ? [jourMois[1], jourMois[2], jourMois[3]]
    : [moisJour![2], moisJour![1], moisJour![3]];

  const sansAccent = nomMois.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const mois = MOIS.find(([debut]) => sansAccent.startsWith(debut))?.[1] ?? NaN;
  let heures = Number(heure[1]);
  if (heure[4]) heures = (heures % 12) + (heure[4].toUpperCase() === 'PM' ? 12 : 0);
  return (
    Date.UTC(Number(annee), mois, Number(jour), heures, Number(heure[2]), Number(heure[3])) -
    lireFuseau(heure[5]) * 3_600_000
  );
}
