import type { Ecoute } from '../modele/ecoute';

const BASE = 'ecoutes-musique';
const MAGASIN = 'ecoutes';

function ouvrir(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const demande = indexedDB.open(BASE, 1);
    demande.onupgradeneeded = () => demande.result.createObjectStore(MAGASIN, { keyPath: 'id' });
    demande.onsuccess = () => resolve(demande.result);
    demande.onerror = () => reject(demande.error);
  });
}

/** Exécute `action`, puis lit son résultat une fois les données réellement enregistrées. */
async function transaction<T>(
  mode: IDBTransactionMode,
  action: (magasin: IDBObjectStore) => () => T,
): Promise<T> {
  const base = await ouvrir();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = base.transaction(MAGASIN, mode);
      // Couvre aussi l'espace disque insuffisant : rien n'est alors enregistré.
      tx.onabort = () => reject(tx.error);
      try {
        const lireResultat = action(tx.objectStore(MAGASIN));
        tx.oncomplete = () => resolve(lireResultat());
      } catch (erreur) {
        reject(erreur);
        tx.abort();
      }
    });
  } finally {
    base.close();
  }
}

/** Enregistre les écoutes et renvoie le nombre de nouvelles, doublons exclus. */
export function ajouterEcoutes(ecoutes: readonly Ecoute[]): Promise<number> {
  return transaction('readwrite', (magasin) => {
    const avant = magasin.count();
    for (const ecoute of ecoutes) magasin.put(ecoute);
    const apres = magasin.count();
    return () => apres.result - avant.result;
  });
}

/** Renvoie toutes les écoutes, sans ordre garanti. */
export function lireEcoutes(): Promise<Ecoute[]> {
  return transaction('readonly', (magasin) => {
    const toutes: IDBRequest<Ecoute[]> = magasin.getAll();
    return () => toutes.result;
  });
}

export function effacerEcoutes(): Promise<void> {
  return transaction('readwrite', (magasin) => {
    magasin.clear();
    return () => undefined;
  });
}

const plageDemo = () => IDBKeyRange.bound('demo|', 'demo|\uffff');

export function compterEcoutes(): Promise<{ total: number; demo: number }> {
  return transaction('readonly', (magasin) => {
    const total = magasin.count();
    const demo = magasin.count(plageDemo());
    return () => ({ total: total.result, demo: demo.result });
  });
}

export function effacerDemo(): Promise<void> {
  return transaction('readwrite', (magasin) => {
    magasin.delete(plageDemo());
    return () => undefined;
  });
}
