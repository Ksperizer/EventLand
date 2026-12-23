/** Wires HTTP, WebSocket and persistence around the use cases. */
import { createServer, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import { WebSocketServer } from 'ws';
import { MAX_MESSAGE_BYTES, type Mode } from '../../partage/protocol/messages.ts';
import { Hub } from '../application/session.ts';
import { Scene } from '../domain/scene.ts';
import type { Config } from './config.ts';
import { staticHandler } from './static.ts';
import { loadSnapshot, saveSnapshot } from './storage.ts';

const SAVE_INTERVAL_MS = 10_000;
const LOCAL_HOSTS = ['localhost', '127.0.0.1'];

export interface RunningServer {
  port: number;
  close(): Promise<void>;
}

/** Only our own pages may open a socket; in local mode, only from this computer. */
function isAllowedOrigin(request: IncomingMessage, mode: Mode): boolean {
  const origin = URL.parse(request.headers.origin ?? '');
  if (!origin || origin.host !== request.headers.host) return false;
  return mode !== 'local' || LOCAL_HOSTS.includes(origin.hostname);
}

export async function startServer(config: Config): Promise<RunningServer> {
  const scene = new Scene(Math.random, loadSnapshot(config.stateFile));
  const hub = new Hub({ scene, mode: config.mode, stationKey: config.stationKey, now: Date.now });
  const http = createServer(staticHandler(config.webRoot));
  const sockets = new WebSocketServer({
    server: http,
    path: '/ws',
    maxPayload: MAX_MESSAGE_BYTES,
    verifyClient: ({ req }: { req: IncomingMessage }) => isAllowedOrigin(req, config.mode),
  });

  sockets.on('connection', (socket) => {
    const session = hub.connect({
      send: (message) => socket.send(JSON.stringify(message)),
      close: () => socket.close(),
    });
    socket.on('message', (data) => session.receive(String(data)));
    socket.on('close', () => session.disconnect());
    // An oversized or malformed frame closes this socket only.
    socket.on('error', () => socket.terminate());
  });

  const persist = () => saveSnapshot(config.stateFile, scene.snapshot());
  hub.maintain();
  const timer = setInterval(() => {
    hub.maintain();
    persist();
  }, SAVE_INTERVAL_MS);

  await new Promise<void>((resolve) =>
    http.listen(config.port, config.mode === 'local' ? '127.0.0.1' : '0.0.0.0', resolve),
  );

  return {
    port: (http.address() as AddressInfo).port,
    close: async () => {
      clearInterval(timer);
      persist();
      for (const socket of sockets.clients) socket.terminate();
      http.closeAllConnections();
      await new Promise((resolve) => http.close(resolve));
    },
  };
}
