import { describe, expect, it } from 'vitest';
import { parseClientMessage } from './messages.ts';

const creation = {
  type: 'creer', couleur: 'vert', accessoire: 'aucun', mouvement: 'costaud', pseudonyme: 'Renard Malin 10',
};

describe('parseClientMessage', () => {
  it.each([
    { type: 'bonjour', role: 'ecran' },
    { type: 'bonjour', role: 'poste', cle: 'secret' },
    creation,
    { type: 'ouvrir', code: 'AB2C' },
    { type: 'modifier', id: 'abc', programme: 'vitesse = 20' },
  ])('accepts $type', (message) => {
    expect(parseClientMessage(JSON.stringify(message))).toEqual(message);
  });

  it.each([
    'not json',
    '{"type":"inconnu"}',
    JSON.stringify({ ...creation, couleur: 'fuchsia' }),
    JSON.stringify({ ...creation, pseudonyme: '<b>moi</b>' }),
    JSON.stringify({ type: 'modifier', id: 'abc' }),
  ])('rejects %s', (raw) => {
    expect(parseClientMessage(raw)).toBeUndefined();
  });
});
