import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { calculerOublies } from '../../calculs/oublies';
import { Donnees } from '../../stockage/donnees';
import { Filtres } from '../filtres/filtres';

@Component({
  imports: [DatePipe, DecimalPipe, Filtres, RouterLink],
  selector: 'app-oublies',
  templateUrl: './oublies.html',
})
export class OubliesPage {
  protected readonly donnees = inject(Donnees);
  protected readonly oublies = computed(() => {
    const ecoutes = this.donnees.ecoutes();
    return (
      ecoutes &&
      calculerOublies(ecoutes, this.donnees.seuilSecondes() * 1_000, this.donnees.rattachements())
    );
  });

  constructor() {
    void this.donnees.charger();
  }
}
