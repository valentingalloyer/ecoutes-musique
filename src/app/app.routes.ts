import { inject } from '@angular/core';
import { type ActivatedRouteSnapshot, Router, Routes } from '@angular/router';
import { Artiste } from './pages/artiste/artiste';
import { Import } from './pages/import/import';
import { Obsessions } from './pages/obsessions/obsessions';
import { OubliesPage } from './pages/oublies/oublies';
import { Temps } from './pages/temps/temps';
import { TopsPage } from './pages/tops/tops';
import { compterEcoutes } from './stockage/stockage';

/** Sans écoute enregistrée, il n'y a rien à montrer : direction l'import. */
async function avecEcoutes() {
  const router = inject(Router);
  const total = await compterEcoutes().then(
    (nombre) => nombre.total,
    () => 0,
  );
  return total > 0 || router.parseUrl('/import');
}

export const routes: Routes = [
  { path: 'import', title: 'Import – Écoutes musique', component: Import },
  {
    path: 'tops',
    title: 'Tops – Écoutes musique',
    component: TopsPage,
    canActivate: [avecEcoutes],
  },
  {
    path: 'artiste/:nom',
    title: (page: ActivatedRouteSnapshot) => `${page.params['nom']} – Écoutes musique`,
    component: Artiste,
    canActivate: [avecEcoutes],
  },
  { path: 'temps', title: 'Temps – Écoutes musique', component: Temps, canActivate: [avecEcoutes] },
  {
    path: 'obsessions',
    title: 'Obsessions – Écoutes musique',
    component: Obsessions,
    canActivate: [avecEcoutes],
  },
  {
    path: 'oublies',
    title: 'Oubliés – Écoutes musique',
    component: OubliesPage,
    canActivate: [avecEcoutes],
  },
  { path: '**', redirectTo: 'tops' },
];
