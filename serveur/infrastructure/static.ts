/** Serves the built interfaces. Nothing is ever loaded from a third party. */
import { readFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, join, sep } from 'node:path';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};

const HEADERS = {
  'content-security-policy': "default-src 'self'",
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
};

const PAGES: Record<string, string> = { '/ecran': '/ecran/index.html', '/poste': '/poste/index.html' };

async function readInside(root: string, url: string): Promise<{ body: Buffer; type: string } | undefined> {
  try {
    const path = decodeURIComponent(new URL(url, 'http://localhost').pathname);
    const file = join(root, PAGES[path] ?? path);
    const type = TYPES[extname(file)];
    if (!type || !file.startsWith(root + sep)) return undefined;
    return { body: await readFile(file), type };
  } catch {
    return undefined;
  }
}

export const staticHandler = (root: string) => async (request: IncomingMessage, response: ServerResponse) => {
  // The phone page takes over "/" in the next release.
  if (request.url === '/') return void response.writeHead(302, { location: '/poste' }).end();
  const found = await readInside(root, request.url ?? '');
  if (!found) return void response.writeHead(404, HEADERS).end();
  response.writeHead(200, { ...HEADERS, 'content-type': found.type }).end(found.body);
};
