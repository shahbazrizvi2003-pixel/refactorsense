import { describe, expect, it } from 'vitest';
import { runGate } from '../../src/gate/gate';
import type { RuleResult } from '../../src/rules/rule';

function makeResult(ruleId: string, passed: boolean): RuleResult {
  return {
    ruleId,
    title: ruleId,
    category: 'quality',
    passed,
    findings: passed
      ? []
      : [{ ruleId, line: 1, column: 0, message: 'fail' }],
  };
}

describe('runGate', () => {
  it('allows when passed count equals minPassCount (boundary)', () => {
    const results = [makeResult('RS-Q01', true), makeResult('RS-Q02', true)];
    const gate = runGate(results, 2);
    expect(gate.allowed).toBe(true);
    expect(gate.passedCount).toBe(2);
  });

  it('blocks when one below the minimum', () => {
    const results = [makeResult('RS-Q01', true), makeResult('RS-Q02', false)];
    const gate = runGate(results, 2);
    expect(gate.allowed).toBe(false);
    expect(gate.passedCount).toBe(1);
  });

  it('allows when all rules pass', () => {
    const results = Array.from({ length: 10 }, (_, i) =>
      makeResult(`RS-Q0${i + 1}`, true)
    );
    const gate = runGate(results, 2);
    expect(gate.allowed).toBe(true);
    expect(gate.passedCount).toBe(10);
    expect(gate.totalCount).toBe(10);
  });

  it('blocks when no rules pass', () => {
    const results = Array.from({ length: 10 }, (_, i) =>
      makeResult(`RS-Q0${i + 1}`, false)
    );
    const gate = runGate(results, 2);
    expect(gate.allowed).toBe(false);
    expect(gate.passedCount).toBe(0);
  });

  it('blocks immediately when a parse error is provided', () => {
    const results = Array.from({ length: 10 }, (_, i) =>
      makeResult(`RS-Q0${i + 1}`, true)
    );
    const gate = runGate(results, 2, {
      line: 3,
      message: 'Syntax error near line 3',
    });
    expect(gate.allowed).toBe(false);
    expect(gate.parseError).toBeDefined();
    expect(gate.parseError?.line).toBe(3);
  });

  it('reports correct totalCount and minPass', () => {
    const results = [makeResult('RS-Q01', true), makeResult('RS-Q02', false)];
    const gate = runGate(results, 3);
    expect(gate.totalCount).toBe(2);
    expect(gate.minPass).toBe(3);
  });
});
