import { describe, expect, it } from 'vitest';
import { runGate } from '../../src/gate/gate';

describe('runGate', () => {
  it('blocks when no results (fail-closed: validation not yet available)', () => {
    const gate = runGate([], 2);
    expect(gate.allowed).toBe(false);
    expect(gate.passedCount).toBe(0);
    expect(gate.totalCount).toBe(0);
  });

  it('blocks immediately when a parse error is provided', () => {
    const gate = runGate([], 2, {
      line: 3,
      message: 'Syntax error near line 3',
    });
    expect(gate.allowed).toBe(false);
    expect(gate.parseError).toBeDefined();
    expect(gate.parseError?.line).toBe(3);
  });

  it('reports correct totalCount and minPass', () => {
    const gate = runGate([], 3);
    expect(gate.totalCount).toBe(0);
    expect(gate.minPass).toBe(3);
  });
});
