import type { LigneSpotify } from '../parseurs/ligne-spotify';

/** Ligne brute fictive, avec les champs que le parseur devra ignorer. */
export interface LigneDemo extends LigneSpotify {
  episode_name: string | null;
  ip_addr: string;
  user_agent: string;
}

export interface Demo {
  /** Au format de l'export Spotify, dans l'ordre chronologique. */
  lignes: LigneDemo[];
  /** Phénomènes placés exprès, à retrouver par les calculs. */
  obsessions: { artiste: string; titre: string; abandonnee: boolean }[];
  artistesOublies: string[];
}

interface Morceau {
  titre: string;
  artiste: string;
  album: string;
  uri: string;
  dureeMs: number;
}

const JOUR = 86_400_000;
const HEURE = 3_600_000;

const GROUPES = 'Marées Lanternes Comètes Fougères Boussoles Falaises Libellules Horloges'.split(
  ' ',
);
const ADJECTIFS = 'Obliques Fantômes Tranquilles Électriques Nocturnes'.split(' ');
const DEBUTS = 'Danse Lettre Route Nuit Maison Chanson Rivière Fenêtre'.split(' ');
const SUITES = [
  'de sel',
  'sans fin',
  'en hiver',
  'du port',
  'de verre',
  "d'avril",
  'perdue',
  'à deux',
];

const MORCEAUX_PAR_ARTISTE = 16;
/** Le dernier morceau de chaque artiste n'est joué que pendant une obsession. */
const MORCEAUX_COURANTS = MORCEAUX_PAR_ARTISTE - 1;
const RANGS_OUBLIES = [4, 7];

/** Générateur pseudo-aléatoire mulberry32 : même graine, même suite. */
function creerHasard(graine: number): () => number {
  let etat = graine;
  return () => {
    etat = (etat + 0x6d2b79f5) | 0;
    let t = Math.imul(etat ^ (etat >>> 15), 1 | etat);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

function uriFictive(numero: number): string {
  return `spotify:track:demo${String(numero).padStart(18, '0')}`;
}

function creerCatalogue(hasard: () => number): Morceau[][] {
  const artistes = ADJECTIFS.flatMap((adjectif) => GROUPES.map((nom) => `Les ${nom} ${adjectif}`));
  return artistes.map((artiste, i) =>
    Array.from({ length: MORCEAUX_PAR_ARTISTE }, (_, j) => {
      const disque = Math.floor(j / 8);
      return {
        titre: `${DEBUTS[j % 8]} ${SUITES[(i + j + disque) % 8]}`,
        artiste,
        album: `${DEBUTS[(i + disque) % 8]}s et ${GROUPES[(i + 3) % 8].toLowerCase()}`,
        uri: uriFictive(i * MORCEAUX_PAR_ARTISTE + j),
        dureeMs: Math.round(150_000 + hasard() * 120_000),
      };
    }),
  );
}

/**
 * Génère un export Spotify fictif et reproductible à partir du 1er janvier de `anneeDebut`.
 * Les artistes oubliés le sont depuis plus de 12 mois à partir de 3 ans de données.
 */
export function genererDemo(graine = 1, anneeDebut = 2020, nbAnnees = 5): Demo {
  const hasard = creerHasard(graine);
  const catalogue = creerCatalogue(hasard);
  const debut = Date.UTC(anneeDebut, 0, 1);
  const nbJours = (Date.UTC(anneeDebut + nbAnnees, 0, 1) - debut) / JOUR;
  const finOublies = nbJours * 0.4;

  // Une obsession de 25 jours tous les 4 mois, et une dernière encore en cours à la fin.
  const candidats = catalogue.filter((_, i) => !RANGS_OUBLIES.includes(i));
  const obsessions: { morceau: Morceau; debut: number; abandonnee: boolean }[] = [];
  const ajouterObsession = (jour: number, abandonnee: boolean) => {
    const morceau = candidats[(obsessions.length * 7) % candidats.length][MORCEAUX_COURANTS];
    obsessions.push({ morceau, debut: jour, abandonnee });
  };
  for (let j = 60; j + 140 < nbJours && obsessions.length < candidats.length - 1; j += 120) {
    ajouterObsession(j, true);
  }
  ajouterObsession(nbJours - 20, false);

  const poids = catalogue.map((_, i) => 1 / (i + 3));
  const poidsTotal = poids.reduce((a, b) => a + b, 0);

  const choisirMorceau = (jour: number): Morceau => {
    const obsession = obsessions.find((o) => jour >= o.debut && jour < o.debut + 25);
    if (obsession && hasard() < 0.08) return obsession.morceau;

    let rang: number;
    do {
      let tirage = hasard() * poidsTotal;
      rang = poids.findIndex((p) => (tirage -= p) < 0);
    } while (rang < 0 || (RANGS_OUBLIES.includes(rang) && jour >= finOublies));

    const numero = Math.floor(hasard() * MORCEAUX_COURANTS);
    const morceau = catalogue[rang][numero];
    // Le premier titre de chaque artiste existe aussi en single, avec une autre URI.
    return numero === 0 && hasard() < 0.3
      ? { ...morceau, album: morceau.titre, uri: uriFictive(100_000 + rang) }
      : morceau;
  };

  const lignes: LigneDemo[] = [];
  let maintenant = debut;

  for (let jour = 0; jour < nbJours; jour++) {
    if (hasard() < 0.1) continue;
    const minuit = debut + jour * JOUR;
    const weekend = [0, 6].includes(new Date(minuit).getUTCDay());

    for (const heure of weekend ? [10, 15, 17, 21] : [7, 12, 17, 20]) {
      if (hasard() < 0.4) continue;
      maintenant = Math.max(maintenant, minuit + (heure + hasard()) * HEURE);
      const aleatoire = hasard() < 0.4;
      const horsLigne = hasard() < 0.05;
      const nbMorceaux = 5 + Math.floor(hasard() * 15);

      for (let n = 0; n < nbMorceaux; n++) {
        const type = hasard();
        const podcast = type < 0.01;
        const inconnu = type >= 0.01 && type < 0.015;
        const morceau = podcast || inconnu ? null : choisirMorceau(jour);
        const passee = hasard() < 0.2;
        const duree = passee
          ? Math.round(1_000 + hasard() * 28_000)
          : (morceau?.dureeMs ?? 1_200_000);
        maintenant += duree + 1_000;

        const ligne: LigneDemo = {
          ts: new Date(maintenant).toISOString().slice(0, 19) + 'Z',
          ms_played: duree,
          master_metadata_track_name: morceau?.titre ?? null,
          master_metadata_album_artist_name: morceau?.artiste ?? null,
          master_metadata_album_album_name: morceau?.album ?? null,
          spotify_track_uri: morceau?.uri ?? null,
          reason_start: n === 0 ? 'clickrow' : 'trackdone',
          reason_end: passee ? 'fwdbtn' : 'trackdone',
          shuffle: aleatoire,
          // Les anciens exports ne renseignent pas toujours ce champ.
          skipped: jour < 365 ? null : passee,
          offline: horsLigne,
          episode_name: podcast ? 'Épisode fictif' : null,
          // Adresse réservée à la documentation (RFC 5737).
          ip_addr: '192.0.2.1',
          user_agent: 'agent-fictif',
        };
        lignes.push(ligne);
        // Quelques lignes en double.
        if (hasard() < 0.002) lignes.push({ ...ligne });
      }
    }
  }

  return {
    lignes,
    obsessions: obsessions.map(({ morceau, abandonnee }) => ({
      artiste: morceau.artiste,
      titre: morceau.titre,
      abandonnee,
    })),
    artistesOublies: RANGS_OUBLIES.map((rang) => catalogue[rang][0].artiste),
  };
}
