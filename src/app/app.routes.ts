import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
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
  { path: 'import', component: Import },
  { path: 'tops', component: TopsPage, canActivate: [avecEcoutes] },
  { path: 'artiste/:nom', component: Artiste, canActivate: [avecEcoutes] },
  { path: 'temps', component: Temps, canActivate: [avecEcoutes] },
  { path: 'obsessions', component: Obsessions, canActivate: [avecEcoutes] },
  { path: 'oublies', component: OubliesPage, canActivate: [avecEcoutes] },
  { path: '**', redirectTo: 'tops' },
];
