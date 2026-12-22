import type { Ecoute } from '../modele/ecoute';

/** Ce que renvoie chaque parseur pour un fichier. */
export interface ResultatParseur {
  ecoutes: Ecoute[];
  /** Podcasts, livres audio et vidéos YouTube ordinaires. */
  nonMusicales: number;
  /** Lignes sans titre ou sans artiste. */
  sansTitre: number;
  /** Lignes dont la date ou la durée est inexploitable. */
  illisibles: number;
}

/** Fichier refusé en entier. Le message est destiné à l'utilisateur. */
export class ErreurFormat extends Error {}
