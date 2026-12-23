import { describe, expect, it } from 'vitest';
import { applySpeed } from './speed.ts';

const walk = (x: number, direction: 1 | -1, vitesse: number, seconds: number) =>
  applySpeed({ x, direction }, vitesse, seconds, 0, 1920);

describe('applySpeed', () => {
  it('moves proportionally to vitesse', () => {
    expect(walk(100, 1, 2, 1).x).toBe(188);
    expect(walk(100, 1, 20, 0.1).x).toBeCloseTo(188);
  });

  it('crosses the screen in under a second at full speed', () => {
    expect(50 * (walk(0, 1, 1, 1).x)).toBeGreaterThan(1920);
  });

  it('bounces off both edges and stays visible', () => {
    expect(walk(1900, 1, 10, 0.1)).toEqual({ x: 1896, direction: -1 });
    expect(walk(10, -1, 10, 0.1)).toEqual({ x: 34, direction: 1 });
    expect(walk(0, 1, 50, 5).x).toBeGreaterThanOrEqual(0);
  });
});
