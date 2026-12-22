import { strFromU8, unzipSync } from 'fflate';
import { ErreurFormat } from '../parseurs/resultat';

/** Un historique à lire, seul ou contenu dans un ZIP. */
export interface Historique {
  nom: string;
  lire: () => Promise<string>;
}

/** endsong_*.json est l'ancien nom de ces fichiers. */
const HISTORIQUE_AUDIO = /(^|\/)(Streaming_History_Audio_[^/]*|endsong_\d+)\.json$/i;
/** Takeout traduit le nom du dossier selon la langue du compte. */
const HISTORIQUE_YOUTUBE = /(^|\/)(watch-history|(history|historique)\/[^/]+)\.(json|html)$/i;
const RECHERCHES = /(search|recherche)[^/]*$/i;
const HISTORIQUE_SIMPLE = /(^|\/)StreamingHistory[^/]*\.json$/i;

/** Trouve les historiques d'un fichier déposé, sans encore décompresser leur contenu. */
export async function trouverHistoriques(fichier: File): Promise<Historique[]> {
  if (/\.(json|html)$/i.test(fichier.name)) {
    if (/Streaming_History_Video/i.test(fichier.name)) {
      throw new ErreurFormat('Les vidéos ne sont pas prises en compte.');
    }
    return [{ nom: fichier.name, lire: () => fichier.text() }];
  }
  if (!/\.zip$/i.test(fichier.name)) {
    throw new ErreurFormat('Déposez un fichier ZIP, JSON ou HTML.');
  }

  const zip = new Uint8Array(await fichier.arrayBuffer());
  const noms: string[] = [];
  try {
    unzipSync(zip, { filter: ({ name }) => (noms.push(name), false) });
  } catch {
    throw new ErreurFormat('Ce ZIP est abîmé ou incomplet.');
  }

  const historiques = noms.filter(
    (nom) => HISTORIQUE_AUDIO.test(nom) || (HISTORIQUE_YOUTUBE.test(nom) && !RECHERCHES.test(nom)),
  );
  if (!historiques.length) {
    throw new ErreurFormat(
      noms.some((nom) => HISTORIQUE_SIMPLE.test(nom))
        ? "C'est l'export Spotify simple. Demandez à Spotify l'« historique de streaming étendu »."
        : "Ce ZIP ne contient pas d'historique Spotify ou YouTube Music.",
    );
  }
  // Un seul fichier décompressé à la fois, pour ménager la mémoire des téléphones.
  return historiques.map((nom) => ({
    nom,
    lire: async () => strFromU8(unzipSync(zip, { filter: ({ name }) => name === nom })[nom]),
  }));
}
