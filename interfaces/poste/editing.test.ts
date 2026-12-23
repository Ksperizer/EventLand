import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { initialProperties } from '../../partage/domain/catalog.ts';
import type { ClientMessage } from '../../partage/protocol/messages.ts';
import { APPLY_DELAY_MS, Editing, speedValueRange } from './editing.ts';

const properties = initialProperties('orange', 'casquette', 'tranquille');
const personnage = { id: 'a', pseudonyme: 'Renard Malin 10', proprietes: properties };

function setup(online = () => true) {
  const sent: ClientMessage[] = [];
  const previewed: number[] = [];
  const feedback: string[] = [];
  const editing = new Editing(personnage, {
    send: (message) => (online() ? Boolean(sent.push(message)) : false),
    preview: (next) => previewed.push(next.vitesse),
    feedback: ({ kind }) => feedback.push(kind),
  });
  return { editing, sent, previewed, feedback };
}

const program = (vitesse: string) => `vitesse = ${vitesse}`;

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('Editing', () => {
  it('applies a valid program 400 ms after the last keystroke', () => {
    const { editing, sent, previewed, feedback } = setup();
    editing.type(program('2'));
    editing.type(program('20'));
    vi.advanceTimersByTime(APPLY_DELAY_MS - 1);
    expect(sent).toHaveLength(0);
    vi.advanceTimersByTime(1);
    expect(sent).toEqual([{ type: 'modifier', id: 'a', programme: 'vitesse = 20' }]);
    expect(previewed).toEqual([20]);
    expect(feedback).toEqual(['ok']);
  });

  it('keeps the last state and explains an invalid program', () => {
    const { editing, sent, previewed, feedback } = setup();
    editing.type(program(''));
    vi.advanceTimersByTime(APPLY_DELAY_MS);
    expect([sent, previewed, feedback]).toEqual([[], [], ['error']]);
  });

  it('sends nothing when nothing changes, but reports clamped values', () => {
    const { editing, sent, feedback } = setup();
    editing.type(program('2'));
    vi.advanceTimersByTime(APPLY_DELAY_MS);
    editing.type(program('900'));
    vi.advanceTimersByTime(APPLY_DELAY_MS);
    expect(sent).toHaveLength(1);
    expect(feedback).toEqual(['ok', 'notice']);
  });

  it('sends after a network cut what could not be sent', () => {
    let online = false;
    const { editing, sent, feedback } = setup(() => online);
    editing.type(program('20'));
    vi.advanceTimersByTime(APPLY_DELAY_MS);
    expect(feedback).toEqual(['offline']);
    online = true;
    editing.reconnected();
    editing.reconnected();
    expect(sent).toHaveLength(1);
  });

  it('undoes back to the program it was opened with', () => {
    const { editing, sent, previewed } = setup();
    editing.type(program('20'));
    vi.advanceTimersByTime(APPLY_DELAY_MS);
    expect(editing.undo()).toContain('vitesse = 2');
    expect(sent.at(-1)).toMatchObject({ programme: expect.stringContaining('vitesse = 2') });
    expect(previewed.at(-1)).toBe(2);
  });

  it('drops the pending change when closed', () => {
    const { editing, sent } = setup();
    editing.type(program('20'));
    editing.close();
    vi.advanceTimersByTime(APPLY_DELAY_MS);
    expect(sent).toHaveLength(0);
  });
});

describe('speedValueRange', () => {
  it('locates the value of "vitesse" so that typing replaces it', () => {
    const source = 'saut = 1\nvitesse = 2\ntaille = 1';
    const range = speedValueRange(source)!;
    expect(source.slice(range.start, range.end)).toBe('2');
    expect(range.line).toBe(1);
    expect(speedValueRange('saut = 1')).toBeUndefined();
  });
});
