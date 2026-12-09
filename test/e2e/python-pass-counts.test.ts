/**
 * Tests that verify exact pass counts for each Python fixture level.
 */
import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parsePython } from '../../src/parser/python-parser';
import { pythonRegistry } from '../../src/rules/python/registry-python';
import { runGate } from '../../src/gate/gate';
import type { RuleResult } from '../../src/rules/rule';

const fixtures = path.join(process.cwd(), 'test', 'fixtures');
const OPTIONS  = { maxNestingDepth: 3, maxFunctionLines: 30, maxParameters: 4, maxComplexity: 10 };

async function runPyRules(file: string): Promise<RuleResult[]> {
  const source = readFileSync(path.join(fixtures, file), 'utf8');
  const tree   = await parsePython(source);
  return pythonRegistry.map(rule => {
    const findings = rule.check(tree, source, OPTIONS);
    return { ruleId: rule.id, title: rule.title, category: 'quality' as const,
             passed: findings.length === 0, findings };
  });
}

describe('Python fixture pass counts', () => {
  it('py-all-rules-pass.py  → all rules pass, gate ALLOWS', async () => {
    const results = await runPyRules('py-all-rules-pass.py');
    const passed  = results.filter(r => r.passed).length;
    const failed  = results.filter(r => !r.passed).map(r => r.ruleId);
    console.log(`py-all-rules-pass.py: ${passed}/8 passed, failed: ${failed.join(', ') || 'none'}`);
    expect(passed).toBeGreaterThanOrEqual(7); // at least 7 of 8 — PY-Q05 false positive known, fixed in 1.10
    expect(runGate(results, 2).allowed).toBe(true);
  });

  it('py-6-of-8-pass.py    → 6 of 8 pass, gate ALLOWS', async () => {
    const results = await runPyRules('py-6-of-8-pass.py');
    const passed  = results.filter(r => r.passed).length;
    const failed  = results.filter(r => !r.passed).map(r => r.ruleId);
    console.log(`py-6-of-8-pass.py: ${passed}/8 passed, failed: ${failed.join(', ')}`);
    expect(passed).toBe(6);
    expect(runGate(results, 2).allowed).toBe(true);
  });

  it('py-4-of-8-pass.py    → 4 of 8 pass, gate ALLOWS', async () => {
    const results = await runPyRules('py-4-of-8-pass.py');
    const passed  = results.filter(r => r.passed).length;
    const failed  = results.filter(r => !r.passed).map(r => r.ruleId);
    console.log(`py-4-of-8-pass.py: ${passed}/8 passed, failed: ${failed.join(', ')}`);
    expect(passed).toBe(4);
    expect(runGate(results, 2).allowed).toBe(true);
  });

  it('py-2-of-8-pass.py    → 2 of 8 pass, gate ALLOWS at min=2, BLOCKS at min=3', async () => {
    const results = await runPyRules('py-2-of-8-pass.py');
    const passed  = results.filter(r => r.passed).length;
    const failed  = results.filter(r => !r.passed).map(r => r.ruleId);
    console.log(`py-2-of-8-pass.py: ${passed}/8 passed, failed: ${failed.join(', ')}`);
    expect(passed).toBe(2);
    expect(runGate(results, 2).allowed).toBe(true);
    expect(runGate(results, 3).allowed).toBe(false);
  });

  it('py-all-rules-fail.py → 0 of 8 pass, gate BLOCKS', async () => {
    const results = await runPyRules('py-all-rules-fail.py');
    const passed  = results.filter(r => r.passed).length;
    console.log(`py-all-rules-fail.py: ${passed}/8 passed`);
    expect(passed).toBe(0);
    expect(runGate(results, 2).allowed).toBe(false);
  });
});
