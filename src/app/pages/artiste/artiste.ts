import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formaterDuree } from '../../calculs/duree';
import { detacher, nomCompte, rattacher } from '../../calculs/rattachements';
import { calculerTops } from '../../calculs/tops';
import { ARTISTE_INCONNU } from '../../modele/ecoute';
import { Donnees } from '../../stockage/donnees';
import { Classement } from '../classement/classement';
import { Disque } from '../disque/disque';
import { Filtres } from '../filtres/filtres';

/** Fiche d'un artiste : ses titres, ses albums et les groupes qui comptent pour lui. */
@Component({
  imports: [Classement, DecimalPipe, Disque, Filtres, RouterLink],
  selector: 'app-artiste',
  templateUrl: './artiste.html',
  styleUrl: './artiste.css',
})
export class Artiste {
  /** Vient de l'adresse de la page. */
  readonly nom = input.required<string>();

  protected readonly donnees = inject(Donnees);
  protected readonly formaterDuree = formaterDuree;
  protected readonly erreur = signal('');

  /** Une fois rattaché, un groupe affiche la fiche de son artiste. */
  protected readonly artiste = computed(() => nomCompte(this.nom(), this.donnees.rattachements()));
  protected readonly rattachable = computed(() => this.artiste() !== ARTISTE_INCONNU);
  protected readonly groupes = computed(() =>
    [...this.donnees.rattachements()]
      .filter(([, artiste]) => artiste === this.artiste())
      .map(([groupe]) => groupe),
  );

  protected readonly tops = computed(() => {
    const ecoutes = this.donnees.ecoutes();
    if (!ecoutes) return null;
    const rattachements = this.donnees.rattachements();
    return calculerTops(
      ecoutes.filter((e) => nomCompte(e.artiste, rattachements) === this.artiste()),
      this.donnees.periode(),
      this.donnees.seuilSecondes() * 1_000,
    );
  });

  /** Un sillon par titre, les 16 premiers seulement. */
  protected readonly sillons = computed(() =>
    (this.tops()?.titres ?? []).slice(0, 16).map((ligne) => ligne.ecoutes),
  );

  /** Artistes auxquels celui-ci peut être rattaché. */
  protected readonly candidats = computed(() => {
    const rattachements = this.donnees.rattachements();
    const noms = new Set((this.donnees.ecoutes() ?? []).map((e) => e.artiste));
    return [...noms]
      .filter((n) => n !== this.artiste() && n !== ARTISTE_INCONNU && !rattachements.has(n))
      .sort((a, b) => a.localeCompare(b, 'fr'));
  });

  constructor() {
    void this.donnees.charger();
  }

  protected rattacher(evenement: Event, champ: HTMLInputElement): void {
    evenement.preventDefault();
    const saisie = champ.value.trim().toLocaleLowerCase('fr');
    const cible = this.candidats().find((nom) => nom.toLocaleLowerCase('fr') === saisie);
    if (!cible) {
      this.erreur.set('Choisissez un artiste de la liste.');
      return;
    }
    this.erreur.set('');
    champ.value = '';
    this.donnees.changerRattachements(
      rattacher(this.donnees.rattachements(), this.artiste(), cible),
    );
  }

  protected detacher(groupe: string): void {
    this.donnees.changerRattachements(detacher(this.donnees.rattachements(), groupe));
  }
}
