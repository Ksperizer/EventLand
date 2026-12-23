import { describe, expect, it } from 'vitest';
import { initialProperties } from '../../partage/domain/catalog.ts';
import type { PublicCharacter } from '../../partage/protocol/messages.ts';
import { ARRIVAL_MS, CHANGE_MS, Stage, TRAIL_SPEED } from './stage.ts';

const properties = initialProperties('orange', 'casquette', 'tranquille');
const character = (id: string, changes: Partial<PublicCharacter['proprietes']> = {}): PublicCharacter => ({
  id,
  pseudonyme: `Renard ${id}`,
  proprietes: { ...properties, ...changes },
});
const newStage = (random = () => 0.5) => new Stage(1920, random);
const run = (stage: Stage, seconds: number) => {
  for (let i = 0; i < seconds * 60; i += 1) stage.advance(1 / 60);
};

describe('Stage', () => {
  it('stages an arrival from above, with a big nickname for three seconds', () => {
    const stage = newStage();
    stage.handle({ type: 'arrivee', personnage: character('a') }, 1000);
    const actor = stage.actor('a')!;
    expect(actor.altitude).toBeGreaterThan(0);
    expect(actor.announcedUntil).toBe(1000 + ARRIVAL_MS);
    run(stage, 3);
    expect(actor.altitude).toBe(0);
  });

  it('shows the changed line and highlights the character for four seconds', () => {
    const stage = newStage();
    stage.handle({ type: 'arrivee', personnage: character('a') }, 0);
    const lines = [{ before: 'vitesse = 2', after: 'vitesse = 20' }];
    stage.handle({ type: 'modification', personnage: character('a', { vitesse: 20 }), lignes: lines }, 500);
    expect(stage.change).toEqual({ id: 'a', nickname: 'Renard a', lines, until: 500 + CHANGE_MS });
    expect(stage.actor('a')!.properties.vitesse).toBe(20);
  });

  it('adopts the full state without replaying any entrance', () => {
    const stage = newStage();
    stage.handle({ type: 'arrivee', personnage: character('a') }, 0);
    stage.handle({ type: 'arrivee', personnage: character('b') }, 0);
    run(stage, 1);
    const x = stage.actor('a')!.x;
    stage.handle({ type: 'etat', mode: 'local', personnages: [character('a', { saut: 3 }), character('c')] }, 5000);
    expect([...stage.actors()].map((a) => a.id).sort()).toEqual(['a', 'c']);
    expect(stage.actor('a')).toMatchObject({ x, properties: { saut: 3 } });
    expect(stage.actor('c')).toMatchObject({ altitude: 0, announcedUntil: 0 });
  });

  it('removes a departing character', () => {
    const stage = newStage();
    stage.handle({ type: 'arrivee', personnage: character('a') }, 0);
    stage.handle({ type: 'depart', id: 'a' }, 1);
    stage.handle({ type: 'refus', raison: 'demande', motif: 'ignored' }, 2);
    expect([...stage.actors()]).toHaveLength(0);
  });

  it('jumps according to "saut" and never at zero', () => {
    const highest = (saut: number) => {
      const stage = newStage(() => 0);
      stage.handle({ type: 'etat', mode: 'local', personnages: [character('a', { saut })] }, 0);
      let top = 0;
      for (let i = 0; i < 120; i += 1) {
        stage.advance(1 / 60);
        top = Math.max(top, stage.actor('a')!.altitude);
      }
      return top;
    };
    expect(highest(0)).toBe(0);
    expect(highest(10)).toBeGreaterThan(highest(1) * 5);
  });

  it('leaves a short trail behind fast characters only', () => {
    const stage = newStage();
    stage.handle({ type: 'etat', mode: 'local', personnages: [character('slow'), character('fast', { vitesse: TRAIL_SPEED })] }, 0);
    run(stage, 1);
    expect(stage.actor('slow')!.trail).toHaveLength(0);
    expect(stage.actor('fast')!.trail.length).toBeGreaterThan(3);
    expect(stage.actor('fast')!.trail.length).toBeLessThanOrEqual(12);
  });
});
