import type { Ecoute } from '../modele/ecoute';
import { debutEcoute, type Periode } from './periode';
import { nomCompte, type Rattachements } from './rattachements';

export interface LigneTop {
  cle: string;
  nom: string;
  /** Artiste d'un titre ou d'un album. */
  artiste: string | null;
  /** Nombre de titres différents d'un artiste. */
  nbTitres?: number;
  ecoutes: number;
  dureeMs: number;
}

export interface Tops {
  artistes: LigneTop[];
  titres: LigneTop[];
  albums: LigneTop[];
  ecoutes: number;
  dureeMs: number;
}

/** Une écoute sans durée connue compte toujours. */
export function estComptee(ecoute: Ecoute, seuilMs: number): boolean {
  return ecoute.dureeMs === null || ecoute.dureeMs >= seuilMs;
}

/** Classe par nombre d'écoutes, puis par temps. Le temps inclut les écoutes sous le seuil. */
export function calculerTops(
  ecoutes: readonly Ecoute[],
  { du, au }: Periode,
  seuilMs: number,
  rattachements: Rattachements = new Map(),
): Tops {
  const artistes = new Map<string, LigneTop>();
  const titres = new Map<string, LigneTop>();
  const albums = new Map<string, LigneTop>();
  const total = { ecoutes: 0, dureeMs: 0 };

  for (const ecoute of ecoutes) {
    const debut = debutEcoute(ecoute);
    if (debut < du || debut >= au) continue;
    const compte = estComptee(ecoute, seuilMs) ? 1 : 0;
    const duree = ecoute.dureeMs ?? 0;
    const ajouter = (top: Map<string, LigneTop>, nom: string, artiste: string | null) => {
      const cle = artiste === null ? nom : `${artiste}\n${nom}`;
      let ligne = top.get(cle);
      if (!ligne) top.set(cle, (ligne = { cle, nom, artiste, ecoutes: 0, dureeMs: 0 }));
      ligne.ecoutes += compte;
      ligne.dureeMs += duree;
    };

    ajouter(artistes, nomCompte(ecoute.artiste, rattachements), null);
    ajouter(titres, ecoute.titre, ecoute.artiste);
    if (ecoute.album) ajouter(albums, ecoute.album, ecoute.artiste);
    total.ecoutes += compte;
    total.dureeMs += duree;
  }

  const classer = (top: Map<string, LigneTop>) =>
    [...top.values()]
      .filter((ligne) => ligne.ecoutes > 0)
      .sort((a, b) => b.ecoutes - a.ecoutes || b.dureeMs - a.dureeMs || (a.cle < b.cle ? -1 : 1));

  const titresClasses = classer(titres);
  for (const { artiste } of titresClasses) {
    const ligne = artistes.get(nomCompte(artiste!, rattachements))!;
    ligne.nbTitres = (ligne.nbTitres ?? 0) + 1;
  }

  return {
    artistes: classer(artistes),
    titres: titresClasses,
    albums: classer(albums),
    ...total,
  };
}
