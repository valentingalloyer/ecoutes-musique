import type { ResultatParseur } from './resultat';
import { parserSpotify } from './spotify';
import { parserYoutubeHtml, parserYoutubeJson } from './youtube-music';

/** Reconnaît la source d'un fichier et le lit avec le bon parseur. */
export function parserFichier(nom: string, contenu: string): ResultatParseur {
  if (/\.html$/i.test(nom)) return parserYoutubeHtml(contenu);
  // Chaque ligne d'un historique Takeout commence par le nom du service.
  if (/^\s*\[\s*\{\s*"header"/.test(contenu)) return parserYoutubeJson(contenu);
  return parserSpotify(contenu);
}
