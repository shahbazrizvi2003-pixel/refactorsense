import { describe, expect, it } from 'vitest';
import { isAllowed } from '../../src/gate/count';

describe('gate boundary logic', () => {
  it('blocks when one below the minimum', () => {
    expect(isAllowed(1, 2)).toBe(false);
  });

  it('allows at exactly the minimum', () => {
    expect(isAllowed(2, 2)).toBe(true);
  });
});
