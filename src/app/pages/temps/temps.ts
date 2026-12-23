import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal, type WritableSignal } from '@angular/core';
import {
  calculerActivite,
  calculerSeuils,
  calendrier,
  niveau,
  regrouper,
  type Mesure,
} from '../../calculs/activite';
import { formaterDuree } from '../../calculs/duree';
import { Donnees } from '../../stockage/donnees';
import { Filtres } from '../filtres/filtres';

type Unite = 'temps' | 'ecoutes';

const NOMBRE = new Intl.NumberFormat('fr');
const JOUR = new Intl.DateTimeFormat('fr', { dateStyle: 'full' });
const MOIS = Array.from({ length: 12 }, (_, mois) =>
  new Intl.DateTimeFormat('fr', { month: 'long' }).format(new Date(2024, mois, 1)),
);
const SEMAINE = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const RIEN: Mesure = { ecoutes: 0, dureeMs: 0 };

function decrire({ ecoutes, dureeMs }: Mesure): string {
  const nombre = `${NOMBRE.format(ecoutes)} ${ecoutes > 1 ? 'écoutes' : 'écoute'}`;
  return dureeMs ? `${nombre}, ${formaterDuree(dureeMs)}` : nombre;
}

@Component({
  imports: [DecimalPipe, Filtres],
  selector: 'app-temps',
  templateUrl: './temps.html',
  styleUrl: './temps.css',
})
export class Temps {
  protected readonly donnees = inject(Donnees);
  protected readonly formaterDuree = formaterDuree;
  protected readonly joursCourts = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  protected readonly heuresReperes = [0, 3, 6, 9, 12, 15, 18, 21];

  private readonly uniteChoisie = signal<Unite>('temps');
  private readonly anneeChoisie = signal<number | null>(null);
  /** Case survolée, touchée ou atteinte au clavier. */
  protected readonly detailJour = signal('');
  protected readonly detailHeure = signal('');

  protected readonly activite = computed(() => {
    const ecoutes = this.donnees.ecoutes();
    if (!ecoutes) return null;
    return calculerActivite(ecoutes, this.donnees.periode(), this.donnees.seuilSecondes() * 1_000);
  });

  /** Sans aucune durée connue (YouTube Music seul), on montre les écoutes. */
  protected readonly unite = computed<Unite>(() =>
    this.activite()?.dureeMs ? this.uniteChoisie() : 'ecoutes',
  );

  protected readonly tranches = computed(() => {
    const tranches = regrouper(this.activite()?.jours ?? new Map());
    const max = tranches.reduce((m, t) => Math.max(m, this.valeur(t)), 0);
    return tranches.map((t) => ({
      nom: t.mois === null ? String(t.annee) : `${MOIS[t.mois]} ${t.annee}`,
      texte: this.formater(this.valeur(t)),
      pourcent: max ? (this.valeur(t) / max) * 100 : 0,
    }));
  });

  protected readonly annees = computed(() => {
    const annees = [...(this.activite()?.jours.keys() ?? [])].map((cle) => +cle.slice(0, 4));
    return [...new Set(annees)].sort((a, b) => a - b);
  });
  protected readonly annee = computed(() => {
    const annees = this.annees();
    const choisie = this.anneeChoisie();
    return choisie !== null && annees.includes(choisie) ? choisie : (annees.at(-1) ?? null);
  });

  protected readonly calendrier = computed(() => {
    const jours = this.activite()?.jours;
    const annee = this.annee();
    if (!jours || annee === null) return null;
    const mois = calendrier(annee);
    const mesure = (cle: string) => jours.get(cle) ?? RIEN;
    const seuils = calculerSeuils(
      mois.flatMap((m) => m.jours.map((j) => this.valeur(mesure(j.cle)))),
    );
    return {
      legende: this.legende(seuils),
      mois: mois.map((m) => ({
        nom: MOIS[m.mois],
        decalage: m.decalage,
        jours: m.jours.map(({ numero, cle }) => ({
          numero,
          niveau: niveau(this.valeur(mesure(cle)), seuils),
          texte: `${JOUR.format(new Date(annee, m.mois, numero))} : ${decrire(mesure(cle))}`,
        })),
      })),
    };
  });

  protected readonly carte = computed(() => {
    const semaine = this.activite()?.semaine ?? [];
    const seuils = calculerSeuils(semaine.flat().map((m) => this.valeur(m)));
    return {
      legende: this.legende(seuils),
      lignes: semaine.map((heures, jour) => ({
        nom: SEMAINE[jour],
        heures: heures.map((mesure, heure) => ({
          niveau: niveau(this.valeur(mesure), seuils),
          texte: `${SEMAINE[jour]}, ${heure} h à ${heure + 1} h : ${decrire(mesure)}`,
        })),
      })),
    };
  });

  constructor() {
    void this.donnees.charger();
  }

  protected choisirUnite(unite: Unite): void {
    this.uniteChoisie.set(unite);
  }

  protected changerAnnee(pas: -1 | 1): void {
    const annees = this.annees();
    this.anneeChoisie.set(annees[annees.indexOf(this.annee()!) + pas]);
    this.detailJour.set('');
  }

  /** Texte de la case sous le pointeur, ou `null` en dehors des cases. */
  protected texteCase(evenement: Event): string | null {
    const cible = evenement.target as HTMLElement;
    return cible.closest('[data-niveau]')?.querySelector('.cache')?.textContent ?? null;
  }

  /** Au doigt, le détail reste affiché une fois le doigt levé. */
  protected quitter(evenement: PointerEvent, detail: WritableSignal<string>): void {
    if (evenement.pointerType === 'mouse') detail.set('');
  }

  protected aideClavier(evenement: Event): string {
    const cadre = evenement.target as HTMLElement;
    return cadre.matches(':focus-visible') ? 'Utilisez les flèches du clavier.' : '';
  }

  /** Flèches : case voisine, ou même colonne sur la ligne voisine. Depuis le cadre : première case. */
  protected parcourir(evenement: KeyboardEvent, parLigne: number): void {
    const pas = new Map([
      ['ArrowLeft', -1],
      ['ArrowRight', 1],
      ['ArrowUp', -parLigne],
      ['ArrowDown', parLigne],
    ]).get(evenement.key);
    if (!pas || evenement.altKey || evenement.ctrlKey || evenement.metaKey) return;
    evenement.preventDefault();
    const cadre = evenement.currentTarget as HTMLElement;
    const cases = [...cadre.querySelectorAll<HTMLElement>('[data-niveau]')];
    const actuelle = cases.indexOf(evenement.target as HTMLElement);
    cases[actuelle < 0 ? 0 : actuelle + pas]?.focus();
  }

  private valeur(mesure: Mesure): number {
    return this.unite() === 'temps' ? mesure.dureeMs : mesure.ecoutes;
  }

  private formater(valeur: number): string {
    return this.unite() === 'temps' ? formaterDuree(valeur) : NOMBRE.format(valeur);
  }

  private legende(seuils: number[]): { niveau: number; texte: string }[] {
    const paliers = seuils.map((s, i) => ({ niveau: i + 1, texte: `≤ ${this.formater(s)}` }));
    const dernier = seuils.at(-1);
    return [
      { niveau: 0, texte: 'rien' },
      ...paliers,
      {
        niveau: seuils.length + 1,
        texte: dernier === undefined ? 'au moins une écoute' : `> ${this.formater(dernier)}`,
      },
    ];
  }
}
