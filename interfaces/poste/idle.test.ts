import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { watchInactivity } from './idle.ts';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('watchInactivity', () => {
  it('warns for ten seconds before returning home, unless someone is there', () => {
    const onWarning = vi.fn();
    const onExpire = vi.fn();
    const activity = watchInactivity(onWarning, onExpire);
    vi.advanceTimersByTime(49_000);
    expect(onWarning).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(onWarning).toHaveBeenLastCalledWith(10);
    activity();
    expect(onWarning).toHaveBeenLastCalledWith(undefined);
    vi.advanceTimersByTime(60_000);
    expect(onExpire).toHaveBeenCalledTimes(1);
  });
});
