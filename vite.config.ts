import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  root: 'interfaces',
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    rollupOptions: { input: { ecran: resolve(import.meta.dirname, 'interfaces/ecran/index.html'), poste: resolve(import.meta.dirname, 'interfaces/poste/index.html') } },
  },
});
