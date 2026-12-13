import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseJava } from '../../src/parser/java-parser';
import { registry } from '../../src/rules/registry';
import { runGate } from '../../src/gate/gate';
import type { RuleResult } from '../../src/rules/rule';

const fixtures = path.join(process.cwd(), 'test', 'fixtures');

async function runAllRules(file: string) {
  const source = readFileSync(path.join(fixtures, file), 'utf8');
  const tree = await parseJava(source);
  const results: RuleResult[] = registry.map(rule => {
    const findings = rule.check(tree, source, {
      maxNestingDepth: 3,
      maxMethodLines: 30,
      maxParameters: 4,
      maxComplexity: 10,
    });
    return { ruleId: rule.id, title: rule.title, category: rule.category, passed: findings.length === 0, findings };
  });
  return results;
}

describe('demo fixture files', () => {
  it('good.java passes all 10 rules', async () => {
    const results = await runAllRules('java-all-rules-pass.java');
    const failed = results.filter(r => !r.passed);
    if (failed.length > 0) {
      console.log('Failed rules:', failed.map(r => `${r.ruleId}: ${r.findings[0]?.message}`));
    }
    expect(failed).toEqual([]);
    const gate = runGate(results, 2);
    expect(gate.allowed).toBe(true);
    expect(gate.passedCount).toBe(10);
  });

  it('bad.java passes 0 rules (gate blocks)', async () => {
    const results = await runAllRules('java-all-rules-fail.java');
    const passed = results.filter(r => r.passed);
    expect(passed.map(r => r.ruleId)).toEqual([]);
    const gate = runGate(results, 2);
    expect(gate.allowed).toBe(false);
  });

  it('medium.java passes exactly 6 rules (gate allows)', async () => {
    const results = await runAllRules('java-some-rules-fail.java');
    const passed = results.filter(r => r.passed);
    expect(passed.length).toBe(6);
    const gate = runGate(results, 2);
    expect(gate.allowed).toBe(true);
  });
});
