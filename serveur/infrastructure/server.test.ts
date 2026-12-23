import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import type { ServerMessage } from '../../partage/protocol/messages.ts';
import { readConfig } from './config.ts';
import { type RunningServer, startServer } from './server.ts';

let directory: string;
let server: RunningServer;

const start = () =>
  startServer(readConfig({
    CLE_POSTE: 'secret', MODE: 'local', PORT: '0',
    FICHIER_ETAT: join(directory, 'etat.json'), DOSSIER_WEB: join(directory, 'web'),
  }));

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'perso-'));
  await mkdir(join(directory, 'web/ecran'), { recursive: true });
  await writeFile(join(directory, 'web/ecran/index.html'), '<h1>ecran</h1>');
  server = await start();
});

afterEach(async () => {
  await server.close();
  await rm(directory, { recursive: true, force: true });
});

const url = (path: string) => `http://127.0.0.1:${server.port}${path}`;

function open(origin = url('')) {
  const socket = new WebSocket(url('/ws').replace('http', 'ws'), { origin });
  const inbox: ServerMessage[] = [];
  socket.on('message', (data) => inbox.push(JSON.parse(String(data))));
  const opened = new Promise<boolean>((resolve) => {
    socket.once('open', () => resolve(true));
    socket.once('error', () => resolve(false));
  });
  const next = (count: number) => new Promise<ServerMessage>((resolve) => {
    const check = () => (inbox.length >= count ? resolve(inbox[count - 1]!) : setTimeout(check, 5));
    check();
  });
  const say = (message: object) => socket.send(JSON.stringify(message));
  return { socket, opened, next, say };
}

describe('configuration', () => {
  it('requires a station key', () => {
    expect(() => readConfig({})).toThrow('CLE_POSTE');
  });

  it('has safe defaults', () => {
    expect(readConfig({ CLE_POSTE: 'k' })).toMatchObject({ mode: 'enligne', port: 3000 });
  });
});

describe('HTTP', () => {
  it('serves the interfaces with a strict content policy', async () => {
    const response = await fetch(url('/ecran'));
    expect(await response.text()).toContain('ecran');
    expect(response.headers.get('content-security-policy')).toContain("default-src 'self'");
  });

  it('redirects the root to the code station and hides everything else', async () => {
    expect((await fetch(url('/'), { redirect: 'manual' })).headers.get('location')).toBe('/poste');
    expect((await fetch(url('/..%2f..%2fetc%2fpasswd'))).status).toBe(404);
    expect((await fetch(url('/%'))).status).toBe(404);
    expect((await fetch(url('/absent.js'))).status).toBe(404);
  });
});

describe('WebSocket', () => {
  it('refuses another origin', async () => {
    expect(await open('http://evil.example').opened).toBe(false);
  });

  it('closes on a message above 2 KB', async () => {
    const client = open();
    await client.opened;
    const closed = new Promise((resolve) => client.socket.once('close', resolve));
    client.socket.send('x'.repeat(3000));
    expect(await closed).toBe(1009);
  });

  it('keeps characters across a restart', async () => {
    const client = open();
    await client.opened;
    client.say({ type: 'bonjour', role: 'poste', cle: 'secret' });
    client.say({ type: 'creer', couleur: 'vert', accessoire: 'aucun', mouvement: 'tranquille', pseudonyme: 'Renard Malin 10' });
    await client.next(2);
    await server.close();
    expect(await readFile(join(directory, 'etat.json'), 'utf8')).toContain('Renard Malin 10');
    server = await start();
    const screen = open();
    await screen.opened;
    screen.say({ type: 'bonjour', role: 'ecran' });
    expect(await screen.next(1)).toMatchObject({ personnages: [{ pseudonyme: 'Renard Malin 10' }] });
  });

  it('starts empty from a damaged save, which it sets aside', async () => {
    await server.close();
    await writeFile(join(directory, 'etat.json'), '{"characters": 3');
    server = await start();
    expect(await readFile(join(directory, 'etat.json.invalide'), 'utf8')).toContain('characters');
  });
});
