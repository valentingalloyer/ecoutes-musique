import { genererDemo } from '../demo/generateur';
import { ErreurFormat } from '../parseurs/resultat';
import { parserFichier } from '../parseurs/parseur';
import { parserSpotify } from '../parseurs/spotify';
import { ajouterEcoutes, effacerDemo } from '../stockage/stockage';
import { trouverHistoriques, type Historique } from './lire-fichiers';

export interface Bilan {
  nouvelles: number;
  doublons: number;
  nonMusicales: number;
  sansTitre: number;
  illisibles: number;
  erreurs: { fichier: string; message: string }[];
}

export type Progression = (fait: number, total: number) => void;

function bilanVide(): Bilan {
  return { nouvelles: 0, doublons: 0, nonMusicales: 0, sansTitre: 0, illisibles: 0, erreurs: [] };
}

function messageErreur(erreur: unknown): string {
  if (erreur instanceof ErreurFormat) return erreur.message;
  if (erreur instanceof DOMException && erreur.name === 'QuotaExceededError') {
    return "Il n'y a plus assez de place sur cet appareil.";
  }
  return "Ce fichier n'a pas pu être importé.";
}

/** Importe les fichiers un par un : un fichier refusé ne bloque pas les autres. */
export async function importerFichiers(
  fichiers: readonly File[],
  progression: Progression,
): Promise<Bilan> {
  const bilan = bilanVide();
  const signaler = (fichier: string, erreur: unknown) =>
    bilan.erreurs.push({ fichier, message: messageErreur(erreur) });

  const historiques: Historique[] = [];
  for (const fichier of fichiers) {
    try {
      historiques.push(...(await trouverHistoriques(fichier)));
    } catch (erreur) {
      signaler(fichier.name, erreur);
    }
  }

  for (const [i, historique] of historiques.entries()) {
    progression(i, historiques.length);
    try {
      const { ecoutes, ...ecartees } = parserFichier(historique.nom, await historique.lire());
      // De vraies écoutes ne doivent jamais se mélanger aux données fictives.
      if (ecoutes.length) await effacerDemo();
      const nouvelles = await ajouterEcoutes(ecoutes);
      bilan.nouvelles += nouvelles;
      bilan.doublons += ecoutes.length - nouvelles;
      bilan.nonMusicales += ecartees.nonMusicales;
      bilan.sansTitre += ecartees.sansTitre;
      bilan.illisibles += ecartees.illisibles;
    } catch (erreur) {
      signaler(historique.nom, erreur);
    }
  }
  return bilan;
}

export async function importerDemo(lignes = genererDemo().lignes): Promise<Bilan> {
  const { ecoutes, ...ecartees } = parserSpotify(JSON.stringify(lignes));
  const nouvelles = await ajouterEcoutes(
    ecoutes.map((e) => ({ ...e, id: `demo|${e.id}`, source: 'demo' })),
  );
  return { ...bilanVide(), ...ecartees, nouvelles, doublons: ecoutes.length - nouvelles };
}
