import { describe, expect, it } from 'vitest';
import { createRateLimiter } from './rate-limit';

describe('createRateLimiter', () => {
  it('allows bursts up to capacity then refills', () => {
    const take = createRateLimiter({ capacity: 2, refillPerSecond: 1 });
    expect(take('a', 0)).toBe(true);
    expect(take('a', 0)).toBe(true);
    expect(take('a', 0)).toBe(false);
    expect(take('b', 0)).toBe(true);
    expect(take('a', 1000)).toBe(true);
  });
});
