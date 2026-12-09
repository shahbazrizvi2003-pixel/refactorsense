import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseJava } from '../../src/parser/java-parser';
import { registry } from '../../src/rules/registry';
import { runGate } from '../../src/gate/gate';
import type { RuleResult } from '../../src/rules/rule';

const fixtures = path.join(process.cwd(), 'test', 'fixtures');

describe('java-all-rules-check.java rule verification', () => {
  it('RS-P01, RS-Q03, RS-Q04, RS-Q05 fail — the other six pass', async () => {
    const source = readFileSync(path.join(fixtures, 'java-all-rules-check.java'), 'utf8');
    const tree = await parseJava(source);

    const results: RuleResult[] = registry.map(rule => {
      const findings = rule.check(tree, source, {
        maxNestingDepth: 3,
        maxMethodLines: 30,
        maxParameters: 4,
        maxComplexity: 10,
      });
      return {
        ruleId: rule.id,
        title: rule.title,
        category: rule.category,
        passed: findings.length === 0,
        findings,
      };
    });

    // Print results so we can see them in test output
    for (const r of results) {
      console.log(
        `${r.passed ? 'PASS' : 'FAIL'} ${r.ruleId}: ${r.passed ? '' : r.findings[0]?.message}`
      );
    }

    const failedIds = results.filter(r => !r.passed).map(r => r.ruleId);
    const passedIds = results.filter(r => r.passed).map(r => r.ruleId);

    // These four must fail
    expect(failedIds).toContain('RS-P01'); // s += i inside loop
    expect(failedIds).toContain('RS-Q03'); // empty catch
    expect(failedIds).toContain('RS-Q04'); // List and ArrayList imported but never used
    expect(failedIds).toContain('RS-Q05'); // magic number 42 and 100

    // Exactly 6 must pass
    expect(passedIds.length).toBe(6);

    // Gate: 6 of 10 pass, minimum 2 → allowed
    const gate = runGate(results, 2);
    expect(gate.allowed).toBe(true);
    expect(gate.passedCount).toBe(6);
  });
});
