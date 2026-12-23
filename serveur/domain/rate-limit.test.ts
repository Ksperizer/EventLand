import { describe, expect, it } from 'vitest';
import { RateLimit } from './rate-limit.ts';

describe('RateLimit', () => {
  it('allows a number of hits per sliding window', () => {
    const limit = new RateLimit(2, 1000);
    expect([limit.allow(0), limit.allow(100), limit.allow(200)]).toEqual([true, true, false]);
    expect(limit.allow(1001)).toBe(true);
  });
});
