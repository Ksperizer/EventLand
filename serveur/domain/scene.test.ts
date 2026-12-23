import { describe, expect, it } from 'vitest';
import { initialProperties } from '../../partage/domain/catalog.ts';
import { PROTECTION_MS, Scene, SCENE_CAPACITY } from './scene.ts';

const NOON = new Date(2027, 0, 7, 12).getTime();
const properties = initialProperties('orange', 'casquette', 'tranquille');
const newScene = () => new Scene(Math.random);
const add = (scene: Scene, now: number) => scene.create('Renard Malin 10', properties, now);

describe('Scene', () => {
  it('creates a character with an identifier, a unique code and a resume token', () => {
    const scene = newScene();
    const { character, events } = add(scene, NOON);
    const other = add(scene, NOON).character;
    expect(character.code).not.toBe(other.code);
    expect(character.token).not.toBe(other.token);
    expect(events).toEqual([{ type: 'arrivee', character }]);
    expect(scene.findByCode(character.code)).toBe(character);
  });

  it('draws another code when one is already taken', () => {
    const draws = [0, 0, 0, 0, 0, 0, 0, 0, 0.5, 0.5, 0.5, 0.5];
    const scene = new Scene(() => draws.shift()!);
    expect(add(scene, NOON).character.code).not.toBe(add(scene, NOON).character.code);
  });

  it('modifies a character and counts the changed lines', () => {
    const scene = newScene();
    const { id } = add(scene, NOON).character;
    const outcome = scene.modify(id, 'vitesse = 20\nsaut = 3', NOON);
    expect(outcome.ok && outcome.events).toMatchObject([
      { type: 'modification', lines: [{ after: 'vitesse = 20' }, { after: 'saut = 3' }] },
    ]);
    expect(scene.find(id)?.properties.vitesse).toBe(20);
    expect(scene.countersFor(NOON)).toEqual({ created: 1, modified: 2 });
  });

  it('stays silent when nothing changes', () => {
    const scene = newScene();
    const { id } = add(scene, NOON).character;
    expect(scene.modify(id, 'vitesse = 2', NOON)).toEqual({ ok: true, events: [] });
  });

  it('refuses an unknown character or an invalid program without changing anything', () => {
    const scene = newScene();
    const { id } = add(scene, NOON).character;
    expect(scene.modify('nobody', 'vitesse = 3', NOON).ok).toBe(false);
    expect(scene.modify(id, 'vitesse =', NOON)).toMatchObject({ ok: false, reason: expect.stringContaining('Ligne 1') });
    expect(scene.find(id)?.properties).toEqual(properties);
  });

  it('keeps sixty characters on stage, the oldest leaving first', () => {
    const scene = newScene();
    const first = add(scene, NOON).character;
    for (let i = 1; i < SCENE_CAPACITY; i += 1) add(scene, NOON + i);
    const { events } = add(scene, NOON + 1000);
    expect(events).toContainEqual({ type: 'depart', id: first.id });
    expect(scene.onStage()).toHaveLength(SCENE_CAPACITY);
    expect(scene.findByCode(first.code)).toBe(first);
  });

  it('brings a character back on stage when its code is edited', () => {
    const scene = newScene();
    const first = add(scene, NOON).character;
    for (let i = 1; i <= SCENE_CAPACITY; i += 1) add(scene, NOON + i);
    const outcome = scene.modify(first.id, 'vitesse = 20', NOON + 100);
    expect(outcome.ok && outcome.events.map((e) => e.type)).toEqual(['arrivee', 'modification', 'depart']);
  });

  it('protects recently modified characters, then trims once protection ends', () => {
    const scene = newScene();
    const ids = Array.from({ length: SCENE_CAPACITY }, (_, i) => add(scene, NOON + i).character.id);
    for (const id of ids) scene.modify(id, 'vitesse = 5', NOON + 100);
    add(scene, NOON + 200);
    expect(scene.onStage()).toHaveLength(SCENE_CAPACITY + 1);
    expect(scene.maintain(NOON + 100 + PROTECTION_MS)).toEqual([{ type: 'depart', id: ids[0] }]);
  });

  it('removes characters overnight but keeps the counters', () => {
    const scene = newScene();
    const { id } = add(scene, NOON).character;
    const tomorrow = NOON + 24 * 3600 * 1000;
    expect(scene.maintain(tomorrow)).toEqual([{ type: 'depart', id }]);
    expect(scene.find(id)).toBeUndefined();
    expect(scene.countersFor(NOON).created).toBe(1);
    expect(scene.countersFor(tomorrow)).toEqual({ created: 0, modified: 0 });
  });

  it('is restored from its snapshot', () => {
    const scene = newScene();
    const { character } = add(scene, NOON);
    const copy = new Scene(Math.random, JSON.parse(JSON.stringify(scene.snapshot())));
    expect(copy.findByCode(character.code)).toEqual(character);
    expect(copy.countersFor(NOON).created).toBe(1);
  });
});
