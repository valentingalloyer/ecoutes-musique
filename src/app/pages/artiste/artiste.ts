import { DecimalPipe } from '@angular/common';
import {
  afterNextRender,
  Component,
  computed,
  type ElementRef,
  inject,
  Injector,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { formaterDuree } from '../../calculs/duree';
import { detacher, nomCompte, rattacher } from '../../calculs/rattachements';
import { calculerTops } from '../../calculs/tops';
import { ARTISTE_INCONNU } from '../../modele/ecoute';
import { Donnees } from '../../stockage/donnees';
import { Classement } from '../classement/classement';
import { Disque } from '../disque/disque';
import { Filtres } from '../filtres/filtres';

/** Fiche d'un artiste : ses titres, ses albums, et les noms et groupes réunis avec lui. */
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
  private readonly injecteur = inject(Injector);
  private readonly titre = viewChild.required<ElementRef<HTMLElement>>('titre');

  /** Une fois fusionné ou rattaché, un nom affiche la fiche de son artiste. */
  protected readonly artiste = computed(() =>
    nomCompte(nomCompte(this.nom(), this.donnees.fusions()), this.donnees.rattachements()),
  );
  protected readonly rattachable = computed(() => this.artiste() !== ARTISTE_INCONNU);
  protected readonly groupes = computed(() =>
    [...this.donnees.rattachements()]
      .filter(([, artiste]) => artiste === this.artiste())
      .map(([groupe]) => groupe),
  );
  /** Noms fusionnés avec cet artiste, ou avec l'un de ses groupes. */
  protected readonly fusions = computed(() =>
    [...this.donnees.fusions()]
      .map(([nom, garde]) => ({ nom, garde }))
      .filter(({ garde }) => nomCompte(garde, this.donnees.rattachements()) === this.artiste()),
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

  /** Artistes avec lesquels réunir celui-ci. Ses propres groupes en sont exclus. */
  protected readonly candidats = computed(() => {
    const rattachements = this.donnees.rattachements();
    const noms = new Set((this.donnees.ecoutes() ?? []).map((e) => e.artiste));
    return [...noms]
      .filter((n) => n !== ARTISTE_INCONNU && nomCompte(n, rattachements) !== this.artiste())
      .sort((a, b) => a.localeCompare(b, 'fr'));
  });

  constructor() {
    void this.donnees.charger();
  }

  /** Artiste saisi, s'il est dans la liste. La fiche va alors changer : on remonte à son titre. */
  protected choisir(champ: HTMLInputElement): string | undefined {
    const saisie = champ.value.trim().toLocaleLowerCase('fr');
    const choisi = this.candidats().find((nom) => nom.toLocaleLowerCase('fr') === saisie);
    this.erreur.set(choisi ? '' : 'Choisissez un artiste de la liste.');
    if (choisi) {
      champ.value = '';
      afterNextRender(() => this.titre().nativeElement.focus(), { injector: this.injecteur });
    }
    return choisi;
  }

  protected rattacher(groupe: string, artiste: string | undefined): void {
    if (!artiste) return;
    this.donnees.changerRattachements(rattacher(this.donnees.rattachements(), groupe, artiste));
  }

  protected fusionner(nom: string, garde: string | undefined): void {
    if (garde) this.donnees.changerFusions(rattacher(this.donnees.fusions(), nom, garde));
  }

  protected separer(nom: string): void {
    this.donnees.changerFusions(detacher(this.donnees.fusions(), nom));
  }

  protected detacher(groupe: string): void {
    this.donnees.changerRattachements(detacher(this.donnees.rattachements(), groupe));
  }
}
