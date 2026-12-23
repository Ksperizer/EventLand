import { describe, expect, it } from 'vitest';
import { ACCESSORIES, COLORS, initialProperties, MOVEMENTS } from './catalog.ts';

describe('catalog', () => {
  it('offers ten colours and eight accessories, "aucun" included', () => {
    expect(COLORS).toHaveLength(10);
    expect(ACCESSORIES).toHaveLength(8);
    expect(ACCESSORIES).toContain('aucun');
  });

  it('lets the movement set jump and size but never speed', () => {
    for (const movement of Object.keys(MOVEMENTS) as (keyof typeof MOVEMENTS)[]) {
      expect(initialProperties('vert', 'aucun', movement)).toMatchObject({
        vitesse: 2,
        ...MOVEMENTS[movement],
      });
    }
  });
});
