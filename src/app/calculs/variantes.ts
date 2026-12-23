import type { Ecoute } from '../modele/ecoute';
import type { Rattachements } from './rattachements';

function sansAccents(texte: string): string {
  return texte
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/œ/g, 'oe');
}

/** Même clé malgré majuscules, accents, espaces, ponctuation, et « & » écrit « et » ou « and ». */
function cleNom(nom: string): string {
  const cle = sansAccents(nom)
    .replace(/&|\band\b/g, ' et ')
    .replace(/[\s\p{P}]/gu, '');
  return cle || nom;
}

/** Écriture à remplacer → écriture la plus écoutée du même artiste. */
export function trouverVariantes(ecoutes: readonly Ecoute[]): ReadonlyMap<string, string> {
  const nombres = new Map<string, number>();
  for (const { artiste } of ecoutes) nombres.set(artiste, (nombres.get(artiste) ?? 0) + 1);

  const parCle = new Map<string, string[]>();
  for (const nom of nombres.keys()) {
    const cle = cleNom(nom);
    parCle.set(cle, [...(parCle.get(cle) ?? []), nom]);
  }

  const variantes = new Map<string, string>();
  for (const noms of parCle.values()) {
    // À égalité, l'ordre des caractères place les majuscules d'abord.
    noms.sort((a, b) => nombres.get(b)! - nombres.get(a)! || (a < b ? -1 : 1));
    for (const nom of noms.slice(1)) variantes.set(nom, noms[0]);
  }
  return variantes;
}

/** Mots qui présentent la même chanson autrement : « Clip officiel », « Audio HQ », « Paroles »… */
const MENTIONS = new Set(
  (
    'clip video videos videoclip audio lyric lyrics paroles visual visuel visualizer visualiser ' +
    'visualiseur mv official officiel officielle officielles oficial explicit hd hq 4k'
  ).split(' '),
);
/** Mots admis à côté d'une mention : « Music Video », « avec paroles », « Clip officiel 2024 »… */
const LIAISON = /^(?:avec|music|only|street|with|\d{4})$/;
const PARENTHESES = /[\s|/:–—-]*[([]([^()[\]]*)[)\]](?:\s+(?:hd|hq|4k)\b)*/gi;
/** Sans parenthèses, une mention doit être « officielle » : « Audio » seul peut être le vrai titre. */
const FIN_FRANCAISE =
  /[\s|/:–—-]+(?:(?:clip|vid[eé]o|audio|lyrics?|visuali[sz]er) )+offici(?:el|elle|al)(?: (?:hd|hq|4k|\d{4}))*$/i;
const FIN_ANGLAISE =
  /[\s|/:–—-]+official (?:(?:music|lyrics?|hd|4k) )*(?:video|audio|clip|mv|m\/v|visuali[sz]er|lyrics)(?: (?:hd|hq|4k|\d{4}))*$/i;
/** « Artiste - Titre » ou « Artiste feat. Invité - Titre ». */
const PREFIXE = /^(.+?)(?:\s+[([]?(?:featuring|feat|ft)\b\.?\s*(.+?)[)\]]?)?\s*[-–—|:]\s+(.+)$/i;

function estMention(texte: string): boolean {
  const mots = sansAccents(texte)
    .replace('m/v', 'mv')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  return (
    mots.some((mot) => MENTIONS.has(mot)) &&
    mots.every((mot) => MENTIONS.has(mot) || LIAISON.test(mot))
  );
}

/** « Artiste - Titre (Clip officiel) » devient « Titre ». */
function nettoyerTitre(
  { titre, artiste, source }: Ecoute,
  autresNoms: ReadonlyMap<string, string>,
): string {
  const net =
    titre
      .replace(PARENTHESES, (tout: string, contenu: string) => (estMention(contenu) ? '' : tout))
      .replace(FIN_FRANCAISE, '')
      .replace(FIN_ANGLAISE, '')
      .trim() || titre;
  // Sur Spotify, « Artiste - 2015 Remaster » est une chanson qui porte le nom de l'artiste.
  if (source !== 'youtube-music') return net;
  const [, nom, invite, reste] = PREFIXE.exec(net) ?? [];
  if (!reste) return net;
  const cle = cleNom(nom);
  if (cle !== cleNom(artiste) && autresNoms.get(cle) !== artiste) return net;
  return invite ? `${reste} (feat. ${invite})` : reste;
}

interface Version {
  brut: string;
  net: string;
  ecoutes: number;
}

/**
 * Réunit les titres d'un artiste qui ne diffèrent que par l'écriture ou par une mention comme
 * « Clip officiel ». Live, remix, remasters et invités restent des titres à part.
 */
export function reunirTitres(ecoutes: readonly Ecoute[], fusions: Rattachements): Ecoute[] {
  const autresNoms = new Map([...fusions].map(([nom, garde]) => [cleNom(nom), garde]));
  const versions = new Map<string, Version>();
  const groupes = new Map<string, Version[]>();
  const versionsEcoutees = ecoutes.map((ecoute) => {
    const { artiste, titre } = ecoute;
    const cleBrute = `${artiste}\n${titre}`;
    let version = versions.get(cleBrute);
    if (!version) {
      const net = nettoyerTitre(ecoute, autresNoms);
      version = { brut: titre, net, ecoutes: 0 };
      versions.set(cleBrute, version);
      const cle = `${artiste}\n${cleNom(net.replace(/\b(?:featuring|ft)\b/gi, 'feat'))}`;
      const groupe = groupes.get(cle);
      if (groupe) groupe.push(version);
      else groupes.set(cle, [version]);
    }
    version.ecoutes++;
    return version;
  });

  for (const groupe of groupes.values()) {
    if (groupe.length === 1) continue;
    // Le titre déjà écrit sans mention passe devant : celui d'un clip est souvent en majuscules.
    const [choisie] = [...groupe].sort(
      (a, b) =>
        Number(b.net === b.brut) - Number(a.net === a.brut) ||
        b.ecoutes - a.ecoutes ||
        (a.net < b.net ? -1 : 1),
    );
    const { net } = choisie;
    for (const version of groupe) version.net = net;
  }
  return ecoutes.map((e, i) => {
    const titre = versionsEcoutees[i].net;
    return titre === e.titre ? e : { ...e, titre };
  });
}
