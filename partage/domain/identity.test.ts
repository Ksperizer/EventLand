import { describe, expect, it } from 'vitest';
import { CODE_LENGTH, isNickname, normalizeCode, randomCode, randomNickname } from './identity.ts';

const sequence = (...values: number[]) => () => values.shift() ?? 0;

describe('nickname', () => {
  it('is an animal, an adjective and a two-digit number', () => {
    expect(randomNickname(sequence(0, 0, 0))).toBe('Renard Malin 10');
    expect(randomNickname(sequence(0.999, 0.999, 0.999))).toMatch(/^\S+ \S+ 99$/);
  });

  it('only accepts values from the closed lists', () => {
    expect(isNickname(randomNickname(Math.random))).toBe(true);
    for (const forged of ['Renard Malin 9', 'Renard Nul 10', 'Bob Malin 10', 'Renard Malin 10 !']) {
      expect(isNickname(forged)).toBe(false);
    }
  });
});

describe('short code', () => {
  it('never uses ambiguous characters', () => {
    for (let i = 0; i < 500; i += 1) {
      const code = randomCode(Math.random);
      expect(code).toHaveLength(CODE_LENGTH);
      expect(code).not.toMatch(/[0O1IL]/);
    }
  });

  it('is normalised from what a visitor types', () => {
    expect(normalizeCode(' ab 2c ')).toBe('AB2C');
  });
});
