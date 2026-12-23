/** Entry point: starts the server and saves the scene before stopping. */
import { readConfig } from './infrastructure/config.ts';
import { startServer } from './infrastructure/server.ts';

const config = readConfig(process.env);
const server = await startServer(config);
console.log(`Serveur prêt : http://localhost:${server.port}/ecran (mode ${config.mode})`);

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => void server.close().then(() => process.exit(0)));
}
