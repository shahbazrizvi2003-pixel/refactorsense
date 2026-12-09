/**
 * Tests that verify exact pass counts for each Java fixture level.
 * These confirm the gate behaves correctly at different quality levels.
 */
import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseJava } from '../../src/parser/java-parser';
import { registry } from '../../src/rules/registry';
import { runGate } from '../../src/gate/gate';
import type { RuleResult } from '../../src/rules/rule';

const fixtures = path.join(process.cwd(), 'test', 'fixtures');
const OPTIONS  = { maxNestingDepth: 3, maxMethodLines: 30, maxParameters: 4, maxComplexity: 10 };

async function runJavaRules(file: string) {
  const source = readFileSync(path.join(fixtures, file), 'utf8');
  const tree   = await parseJava(source);
  return registry.map(rule => {
    const findings = rule.check(tree, source, OPTIONS);
    return { ruleId: rule.id, title: rule.title, category: rule.category,
             passed: findings.length === 0, findings } as RuleResult;
  });
}

describe('Java fixture pass counts', () => {
  it('java-all-rules-pass.java  → 10 of 10 pass, gate ALLOWS', async () => {
    const results = await runJavaRules('java-all-rules-pass.java');
    const passed  = results.filter(r => r.passed).length;
    console.log(`java-all-rules-pass.java: ${passed}/10 passed`);
    expect(passed).toBe(10);
    expect(runGate(results, 2).allowed).toBe(true);
  });

  it('java-8-of-10-pass.java   → 8 of 10 pass, gate ALLOWS', async () => {
    const results = await runJavaRules('java-8-of-10-pass.java');
    const passed  = results.filter(r => r.passed).length;
    const failed  = results.filter(r => !r.passed).map(r => r.ruleId);
    console.log(`java-8-of-10-pass.java: ${passed}/10 passed, failed: ${failed.join(', ')}`);
    expect(passed).toBe(8);
    expect(runGate(results, 2).allowed).toBe(true);
  });

  it('java-5-of-10-pass.java   → 5 of 10 pass, gate ALLOWS', async () => {
    const results = await runJavaRules('java-5-of-10-pass.java');
    const passed  = results.filter(r => r.passed).length;
    const failed  = results.filter(r => !r.passed).map(r => r.ruleId);
    console.log(`java-5-of-10-pass.java: ${passed}/10 passed, failed: ${failed.join(', ')}`);
    expect(passed).toBe(5);
    expect(runGate(results, 2).allowed).toBe(true);
  });

  it('java-2-of-10-pass.java   → at least 1 pass, gate depends on minPass', async () => {
    const results = await runJavaRules('java-2-of-10-pass.java');
    const passed  = results.filter(r => r.passed).length;
    const failed  = results.filter(r => !r.passed).map(r => r.ruleId);
    console.log(`java-2-of-10-pass.java: ${passed}/10 passed, failed: ${failed.join(', ')}`);
    expect(passed).toBeGreaterThanOrEqual(1);
    expect(passed).toBeLessThanOrEqual(3);
    expect(runGate(results, passed).allowed).toBe(true);   // passes at its own count
    expect(runGate(results, passed + 1).allowed).toBe(false); // fails one above
  });

  it('java-all-rules-fail.java → 0 of 10 pass, gate BLOCKS', async () => {
    const results = await runJavaRules('java-all-rules-fail.java');
    const passed  = results.filter(r => r.passed).length;
    console.log(`java-all-rules-fail.java: ${passed}/10 passed`);
    expect(passed).toBe(0);
    expect(runGate(results, 2).allowed).toBe(false);
  });
});
