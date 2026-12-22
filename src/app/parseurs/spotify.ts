import type { LigneSpotify } from './ligne-spotify';
import { ErreurFormat, type ResultatParseur } from './resultat';

/** Le contenu du fichier n'est pas fiable : chaque champ est vérifié avant usage. */
type LigneBrute = Partial<
  Record<keyof LigneSpotify | 'episode_name' | 'audiobook_title' | 'endTime', unknown>
>;

const DATE_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;

const estObjet = (v: unknown): v is LigneBrute => typeof v === 'object' && v !== null;
const texte = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v : null);
const booleen = (v: unknown): boolean | null => (typeof v === 'boolean' ? v : null);

/** Lit un fichier Streaming_History_Audio_*.json. */
export function parserSpotify(contenu: string): ResultatParseur {
  let lignes: unknown;
  try {
    lignes = JSON.parse(contenu);
  } catch {
    throw new ErreurFormat('Ce fichier est abîmé ou incomplet.');
  }
  if (!Array.isArray(lignes)) {
    throw new ErreurFormat("Ce fichier n'est pas un historique Spotify ou YouTube Music.");
  }
  const premiere: unknown = lignes[0];
  if (estObjet(premiere) && !('ts' in premiere)) {
    throw new ErreurFormat(
      'endTime' in premiere
        ? "C'est l'export Spotify simple. Demandez à Spotify l'« historique de streaming étendu »."
        : "Ce fichier n'est pas un historique Spotify ou YouTube Music.",
    );
  }

  const resultat: ResultatParseur = { ecoutes: [], nonMusicales: 0, sansTitre: 0, illisibles: 0 };

  for (const ligne of lignes as unknown[]) {
    if (!estObjet(ligne)) {
      resultat.illisibles++;
      continue;
    }
    const titre = texte(ligne.master_metadata_track_name);
    const artiste = texte(ligne.master_metadata_album_artist_name);
    if (!titre || !artiste) {
      if (texte(ligne.episode_name) || texte(ligne.audiobook_title)) resultat.nonMusicales++;
      else resultat.sansTitre++;
      continue;
    }

    const ts = texte(ligne.ts);
    const fin = ts && DATE_UTC.test(ts) ? Date.parse(ts) : NaN;
    const dureeMs = ligne.ms_played;
    if (Number.isNaN(fin) || typeof dureeMs !== 'number' || dureeMs < 0) {
      resultat.illisibles++;
      continue;
    }

    const uri = texte(ligne.spotify_track_uri);
    // Champs repris un par un : ip_addr, user_agent et le reste ne sont jamais copiés.
    resultat.ecoutes.push({
      id: ['spotify', fin, uri ?? `${artiste}|${titre}`, dureeMs].join('|'),
      source: 'spotify',
      fin,
      dureeMs,
      titre,
      artiste,
      album: texte(ligne.master_metadata_album_album_name),
      uri,
      raisonDebut: texte(ligne.reason_start),
      raisonFin: texte(ligne.reason_end),
      aleatoire: booleen(ligne.shuffle),
      passee: booleen(ligne.skipped),
      horsLigne: booleen(ligne.offline),
    });
  }
  return resultat;
}
