/** Settings read from environment variables. */
import { resolve } from 'node:path';
import type { Mode } from '../../partage/protocol/messages.ts';

export interface Config {
  stationKey: string;
  mode: Mode;
  port: number;
  stateFile: string;
  webRoot: string;
}

export function readConfig(env: Record<string, string | undefined>): Config {
  if (!env.CLE_POSTE) throw new Error('Définis la variable CLE_POSTE (voir le fichier .env.example).');
  return {
    stationKey: env.CLE_POSTE,
    mode: env.MODE === 'local' ? 'local' : 'enligne',
    port: Number(env.PORT ?? 3000),
    stateFile: resolve(env.FICHIER_ETAT ?? 'data/etat.json'),
    webRoot: resolve(env.DOSSIER_WEB ?? 'dist'),
  };
}
