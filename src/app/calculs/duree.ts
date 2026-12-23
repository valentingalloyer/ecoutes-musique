import type { Mesure } from './activite';

const NOMBRE = new Intl.NumberFormat('fr');

/** Durée lisible : « 45 min », « 3 h 05 », « 1 250 h ». */
export function formaterDuree(ms: number): string {
  const minutes = Math.round(ms / 60_000);
  if (minutes < 1) return ms > 0 ? '< 1 min' : '0 min';
  if (minutes < 60) return `${minutes} min`;
  const heures = Math.floor(minutes / 60);
  if (heures >= 100) return `${NOMBRE.format(Math.round(minutes / 60))} h`;
  return `${heures} h ${String(minutes % 60).padStart(2, '0')}`;
}

/** « 45 écoutes, 3 h 05 », ou « 45 écoutes » sans durée connue. */
export function decrire({ ecoutes, dureeMs }: Mesure): string {
  const nombre = `${NOMBRE.format(ecoutes)} ${ecoutes > 1 ? 'écoutes' : 'écoute'}`;
  return dureeMs ? `${nombre}, ${formaterDuree(dureeMs)}` : nombre;
}
