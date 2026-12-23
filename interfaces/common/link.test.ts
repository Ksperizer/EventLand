import { describe, expect, it } from 'vitest';
import type { ServerMessage } from '../../partage/protocol/messages.ts';
import { openLink, type SocketLike } from './link.ts';

class FakeSocket implements SocketLike {
  sent: string[] = [];
  onopen: (() => void) | null = null;
  onclose: (() => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  send(data: string) { this.sent.push(data); }
  close() { this.onclose?.(); }
}

function setup() {
  const sockets: FakeSocket[] = [];
  const delays: number[] = [];
  const pending: (() => void)[] = [];
  const received: ServerMessage[] = [];
  const statuses: boolean[] = [];
  const link = openLink({
    connect: () => { const s = new FakeSocket(); sockets.push(s); return s; },
    hello: { type: 'bonjour', role: 'ecran' },
    onMessage: (m) => received.push(m),
    onStatus: (online) => statuses.push(online),
    schedule: (task, delay) => { pending.push(task); delays.push(delay); },
  });
  return { link, sockets, delays, received, statuses, retry: () => pending.shift()?.() };
}

describe('openLink', () => {
  it('greets the server and delivers its messages', () => {
    const { link, sockets, received, statuses } = setup();
    expect(link.send({ type: 'ouvrir', code: 'AB2C' })).toBe(false);
    sockets[0]!.onopen!();
    sockets[0]!.onmessage!({ data: '{"type":"depart","id":"a"}' });
    expect(link.send({ type: 'ouvrir', code: 'AB2C' })).toBe(true);
    expect(sockets[0]!.sent).toHaveLength(2);
    expect(sockets[0]!.sent[0]).toContain('bonjour');
    expect(received).toEqual([{ type: 'depart', id: 'a' }]);
    expect(statuses).toEqual([true]);
  });

  it('reconnects with a growing delay capped at five seconds', () => {
    const { sockets, delays, retry } = setup();
    for (let i = 0; i < 6; i += 1) {
      sockets.at(-1)!.close();
      retry();
    }
    expect(delays).toEqual([500, 1000, 2000, 4000, 5000, 5000]);
    sockets.at(-1)!.onopen!();
    sockets.at(-1)!.close();
    expect(delays.at(-1)).toBe(500);
  });

  it('stays closed once stopped', () => {
    const { link, sockets, delays } = setup();
    link.stop();
    expect(delays).toHaveLength(0);
    expect(sockets).toHaveLength(1);
  });
});
