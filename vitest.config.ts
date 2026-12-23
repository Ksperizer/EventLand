import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['{partage,serveur,interfaces}/**/*.test.ts'],
    passWithNoTests: true,
    coverage: {
      provider: 'v8',
      // Business logic only: DOM and Canvas adapters are exercised by the Playwright suite.
      include: ['partage/**/*.ts', 'serveur/**/*.ts', 'interfaces/**/*.ts'],
      exclude: ['**/*.test.ts', '**/*.dom.ts', '**/main.ts', 'partage/protocole/messages.ts'],
      thresholds: { lines: 90, functions: 90, branches: 90, statements: 90 },
    },
  },
});
