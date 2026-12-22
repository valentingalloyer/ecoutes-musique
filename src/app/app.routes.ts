import { Routes } from '@angular/router';
import { Import } from './pages/import/import';

export const routes: Routes = [
  { path: 'import', component: Import },
  { path: '**', redirectTo: 'import' },
];
