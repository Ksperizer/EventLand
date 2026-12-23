import { describe, expect, it } from 'vitest';
import type { ServerMessage } from '../../partage/protocol/messages.ts';
import { Scene } from '../domain/scene.ts';
import { Hub } from './session.ts';

function setup() {
  let now = new Date(2027, 0, 7, 12).getTime();
  const hub = new Hub({ scene: new Scene(Math.random), mode: 'local', stationKey: 'secret', now: () => now });
  const connect = () => {
    const inbox: ServerMessage[] = [];
    let open = true;
    const session = hub.connect({ send: (m) => inbox.push(m), close: () => { open = false; } });
    const say = (message: object) => session.receive(JSON.stringify(message));
    return { inbox, say, session, isOpen: () => open, last: () => inbox.at(-1)! };
  };
  const station = () => {
    const client = connect();
    client.say({ type: 'bonjour', role: 'poste', cle: 'secret' });
    return client;
  };
  return { hub, connect, station, wait: (ms: number) => { now += ms; } };
}

const creation = {
  type: 'creer', couleur: 'vert', accessoire: 'aucun', mouvement: 'tranquille', pseudonyme: 'Renard Malin 10',
};

function created(client: { inbox: ServerMessage[] }) {
  const message = client.inbox.find((m) => m.type === 'cree');
  if (message?.type !== 'cree') throw new Error('no character created');
  return message;
}

describe('Hub', () => {
  it('sends the whole state on connection, without codes or tokens', () => {
    const { station, connect } = setup();
    station().say(creation);
    const screen = connect();
    screen.say({ type: 'bonjour', role: 'ecran' });
    const state = screen.last();
    expect(state).toMatchObject({ type: 'etat', mode: 'local', personnages: [{ pseudonyme: 'Renard Malin 10' }] });
    expect(JSON.stringify(state)).not.toMatch(/code|jeton/);
  });

  it('closes a station that gives a wrong key', () => {
    const { connect } = setup();
    const client = connect();
    client.say({ type: 'bonjour', role: 'poste', cle: 'nope' });
    expect(client.last()).toMatchObject({ type: 'refus', raison: 'cle' });
    expect(client.isOpen()).toBe(false);
  });

  it('lets only an authenticated station change the scene', () => {
    const { connect } = setup();
    const screen = connect();
    screen.say(creation);
    screen.say({ type: 'bonjour', role: 'ecran' });
    screen.say(creation);
    expect(screen.inbox.map((m) => m.type)).toEqual(['refus', 'etat', 'refus']);
  });

  it('announces arrivals and modifications to every client', () => {
    const { connect, station } = setup();
    const screen = connect();
    screen.say({ type: 'bonjour', role: 'ecran' });
    const poste = station();
    poste.say(creation);
    const { personnage, code } = created(poste);
    expect(screen.last()).toMatchObject({ type: 'arrivee', personnage });
    poste.say({ type: 'modifier', id: personnage.id, programme: 'vitesse = 20' });
    expect(screen.last()).toMatchObject({ type: 'modification', lignes: [{ before: 'vitesse = 2', after: 'vitesse = 20' }] });
    poste.say({ type: 'ouvrir', code: code.toLowerCase() });
    expect(poste.last()).toMatchObject({ type: 'ouvert', code, personnage: { proprietes: { vitesse: 20 } } });
  });

  it('explains refusals in words a visitor understands', () => {
    const { station } = setup();
    const poste = station();
    poste.say({ type: 'ouvrir', code: 'ZZZZ' });
    expect(poste.last()).toMatchObject({ type: 'refus', motif: expect.stringContaining('code') });
    poste.say({ type: 'modifier', id: 'x', programme: 'vitesse = 3' });
    expect(poste.last().type).toBe('refus');
    poste.session.receive('garbage');
    expect(poste.last().type).toBe('refus');
  });

  it('limits creations and modifications per connection', () => {
    const { station, wait } = setup();
    const poste = station();
    poste.say(creation);
    poste.say(creation);
    expect(poste.last().type).toBe('refus');
    wait(10_000);
    poste.say(creation);
    expect(poste.inbox.filter((m) => m.type === 'cree')).toHaveLength(2);
    const { personnage } = created(poste);
    for (let i = 1; i <= 6; i += 1) poste.say({ type: 'modifier', id: personnage.id, programme: `vitesse = ${i + 2}` });
    expect(poste.last().type).toBe('refus');
  });

  it('broadcasts departures and forgets closed clients', () => {
    const { hub, connect, station, wait } = setup();
    const screen = connect();
    screen.say({ type: 'bonjour', role: 'ecran' });
    const gone = connect();
    gone.say({ type: 'bonjour', role: 'ecran' });
    gone.session.disconnect();
    station().say(creation);
    wait(24 * 3600 * 1000);
    hub.maintain();
    expect(screen.last().type).toBe('depart');
    expect(gone.inbox).toHaveLength(1);
  });
});
