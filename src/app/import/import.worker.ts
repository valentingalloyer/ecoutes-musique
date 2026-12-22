/// <reference lib="webworker" />
import { importerDemo, importerFichiers, type Bilan } from './importer';

/** Fichiers à importer, ou données fictives. */
export type DemandeImport = File[] | 'demo';

export type MessageImport =
  | { type: 'progression'; fait: number; total: number }
  | { type: 'bilan'; bilan: Bilan }
  | { type: 'echec' };

const envoyer = (message: MessageImport) => postMessage(message);

addEventListener('message', async ({ data }: MessageEvent<DemandeImport>) => {
  try {
    const bilan =
      data === 'demo'
        ? await importerDemo()
        : await importerFichiers(data, (fait, total) =>
            envoyer({ type: 'progression', fait, total }),
          );
    envoyer({ type: 'bilan', bilan });
  } catch {
    envoyer({ type: 'echec' });
  }
});
