import { DecimalPipe } from '@angular/common';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { DemandeImport, MessageImport } from '../../import/import.worker';
import type { Bilan } from '../../import/importer';
import { Donnees } from '../../stockage/donnees';
import { compterEcoutes, effacerEcoutes } from '../../stockage/stockage';

@Component({
  imports: [DecimalPipe, RouterLink],
  selector: 'app-import',
  templateUrl: './import.html',
  styleUrl: './import.css',
  // Toute la page accepte le dépôt : à côté de la zone, le navigateur ouvrirait le fichier.
  host: {
    '(window:dragover)': 'survoler($event)',
    '(window:dragleave)': 'survol.set(false)',
    '(window:drop)': 'deposer($event)',
  },
})
export class Import {
  protected readonly nombre = signal<{ total: number; demo: number } | null>(null);
  protected readonly survol = signal(false);
  protected readonly enCours = signal(false);
  protected readonly progression = signal<{ fait: number; total: number } | null>(null);
  protected readonly bilan = signal<Bilan | null>(null);
  protected readonly erreur = signal<string | null>(null);
  protected readonly lignesBilan = computed(() => {
    const b = this.bilan();
    if (!b) return [];
    return [
      { nom: 'Nouvelles écoutes', valeur: b.nouvelles, toujours: true },
      { nom: 'Doublons ignorés', valeur: b.doublons, toujours: false },
      { nom: 'Podcasts, livres audio et vidéos ignorés', valeur: b.nonMusicales, toujours: false },
      { nom: 'Sans titre ou sans artiste', valeur: b.sansTitre, toujours: false },
      { nom: 'Lignes illisibles', valeur: b.illisibles, toujours: false },
    ].filter((ligne) => ligne.toujours || ligne.valeur);
  });

  private readonly donnees = inject(Donnees);
  private worker: Worker | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.worker?.terminate());
    void this.actualiser();
  }

  protected survoler(evenement: DragEvent): void {
    evenement.preventDefault();
    this.survol.set(!this.enCours());
  }

  protected deposer(evenement: DragEvent): void {
    evenement.preventDefault();
    this.survol.set(false);
    this.importerFichiers(evenement.dataTransfer?.files);
  }

  protected choisir(champ: HTMLInputElement): void {
    this.importerFichiers(champ.files);
    // Permet de choisir à nouveau le même fichier.
    champ.value = '';
  }

  protected importer(demande: DemandeImport): void {
    if (this.enCours()) return;
    this.enCours.set(true);
    this.progression.set(null);
    this.bilan.set(null);
    this.erreur.set(null);

    const worker = new Worker(new URL('../../import/import.worker', import.meta.url), {
      type: 'module',
    });
    this.worker = worker;
    worker.onmessage = ({ data }: MessageEvent<MessageImport>) => {
      if (data.type === 'progression') this.progression.set(data);
      else void this.terminer(data.type === 'bilan' ? data.bilan : null);
    };
    worker.onerror = () => void this.terminer(null);
    worker.postMessage(demande);
  }

  protected async toutEffacer(): Promise<void> {
    if (
      !confirm(
        'Effacer toutes les écoutes, les rattachements et les fusions d’artistes de cet appareil ?',
      )
    )
      return;
    try {
      await effacerEcoutes();
      this.donnees.changerFusions(new Map());
      this.donnees.changerRattachements(new Map());
      this.donnees.invalider();
      this.bilan.set(null);
      this.erreur.set(null);
    } catch {
      this.erreur.set("Les écoutes n'ont pas pu être effacées.");
    }
    await this.actualiser();
  }

  private importerFichiers(fichiers: FileList | null | undefined): void {
    if (fichiers?.length) this.importer(Array.from(fichiers));
  }

  private async terminer(bilan: Bilan | null): Promise<void> {
    this.worker?.terminate();
    this.worker = null;
    this.donnees.invalider();
    this.bilan.set(bilan);
    if (!bilan) this.erreur.set("L'import a échoué. Réessayez.");
    // Demande au navigateur de ne pas effacer les données de lui-même.
    else if (bilan.nouvelles) void navigator.storage?.persist?.();
    await this.actualiser();
    this.enCours.set(false);
  }

  private async actualiser(): Promise<void> {
    try {
      this.nombre.set(await compterEcoutes());
    } catch {
      this.erreur.set(
        "Ce navigateur bloque l'enregistrement des données. Essayez hors navigation privée.",
      );
    }
  }
}
