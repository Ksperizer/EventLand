import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from '@playwright/test';

const PORT = 3111;

export default defineConfig({
  testDir: 'tests',
  use: { baseURL: `http://127.0.0.1:${PORT}`, viewport: { width: 1440, height: 900 } },
  webServer: {
    command: 'node serveur/main.ts',
    url: `http://127.0.0.1:${PORT}/ecran`,
    env: {
      CLE_POSTE: 'cle-de-test',
      MODE: 'local',
      PORT: String(PORT),
      FICHIER_ETAT: join(tmpdir(), `perso-${process.pid}.json`),
    },
  },
});
