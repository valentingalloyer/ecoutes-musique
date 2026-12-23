import { ARTISTE_INCONNU, type Ecoute } from '../modele/ecoute';
import { calculerPeriode, debutEcoute, etendue } from './periode';
import { nomCompte, type Rattachements } from './rattachements';
import { estComptee } from './tops';

const MINIMUM = 50;

export interface ArtisteOublie {
  artiste: string;
  ecoutes: number;
  derniere: number;
}

export interface Oublies {
  artistes: ArtisteOublie[];
  /** `false` si l'historique couvre moins de 12 mois : personne ne peut encore être oublié. */
  assezDeRecul: boolean;
}

/**
 * Artistes écoutés au moins 50 fois, mais plus du tout dans les 12 derniers mois.
 * Ces 12 mois partent de la dernière écoute importée, pas d'aujourd'hui.
 */
export function calculerOublies(
  ecoutes: readonly Ecoute[],
  seuilMs: number,
  rattachements: Rattachements = new Map(),
): Oublies {
  const bornes = etendue(ecoutes);
  if (!bornes) return { artistes: [], assezDeRecul: false };
  const limite = calculerPeriode({ type: '12-mois', du: '', au: '' }, bornes.au).du;

  const artistes = new Map<string, ArtisteOublie>();
  for (const ecoute of ecoutes) {
    if (!estComptee(ecoute, seuilMs) || ecoute.artiste === ARTISTE_INCONNU) continue;
    const debut = debutEcoute(ecoute);
    const artiste = nomCompte(ecoute.artiste, rattachements);
    const ligne = artistes.get(artiste);
    if (ligne) {
      ligne.ecoutes++;
      if (debut > ligne.derniere) ligne.derniere = debut;
    } else {
      artistes.set(artiste, { artiste, ecoutes: 1, derniere: debut });
    }
  }
  return {
    artistes: [...artistes.values()]
      .filter((a) => a.ecoutes >= MINIMUM && a.derniere < limite)
      .sort((a, b) => b.ecoutes - a.ecoutes || a.derniere - b.derniere),
    assezDeRecul: bornes.du < limite,
  };
}
