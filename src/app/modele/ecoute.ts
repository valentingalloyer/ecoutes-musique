/** Une écoute, quelle que soit la plateforme d'origine. */
export interface Ecoute {
  /** Identifiant stable : réimporter la même écoute redonne le même. */
  id: string;
  source: 'spotify' | 'youtube-music';
  /** Fin d'écoute, en millisecondes UTC. */
  fin: number;
  /** `null` si la source ne donne pas la durée. */
  dureeMs: number | null;
  titre: string;
  artiste: string;
  album: string | null;
  uri: string | null;
  raisonDebut: string | null;
  raisonFin: string | null;
  aleatoire: boolean | null;
  passee: boolean | null;
  horsLigne: boolean | null;
}
