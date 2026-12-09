import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseJava } from '../../src/parser/java-parser';
import { registry } from '../../src/rules/registry';
import { runGate } from '../../src/gate/gate';
import type { RuleResult } from '../../src/rules/rule';

const fixtures = path.join(process.cwd(), 'test', 'fixtures');

describe('StudentGradeManager.java — all 10 rules fail', () => {
  it('every single rule fails and the gate blocks execution', async () => {
    const source = readFileSync(
      path.join(fixtures, 'StudentGradeManager.java'),
      'utf8'
    );
    const tree = await parseJava(source);

    const results: RuleResult[] = registry.map(rule => {
      const findings = rule.check(tree, source, {
        maxNestingDepth: 3,
        maxMethodLines:  30,
        maxParameters:   4,
        maxComplexity:   10,
      });
      return {
        ruleId:   rule.id,
        title:    rule.title,
        category: rule.category,
        passed:   findings.length === 0,
        findings,
      };
    });

    // Print results so they appear in test output
    console.log('\n── StudentGradeManager results ──');
    for (const r of results) {
      const icon = r.passed ? '✓ PASS' : '✗ FAIL';
      console.log(`${icon}  ${r.ruleId}  ${r.title}`);
      if (!r.passed) {
        console.log(`       → ${r.findings[0]?.message} (line ${r.findings[0]?.line})`);
      }
    }

    const failedIds = results.filter(r => !r.passed).map(r => r.ruleId);
    const passedIds = results.filter(r =>  r.passed).map(r => r.ruleId);

    console.log(`\nFailed (${failedIds.length}): ${failedIds.join(', ')}`);
    console.log(`Passed (${passedIds.length}): ${passedIds.join(', ') || 'none'}`);

    // Every rule must fail
    expect(failedIds).toContain('RS-P01'); // string concat in loop
    expect(failedIds).toContain('RS-P02'); // contains() in loop
    expect(failedIds).toContain('RS-P03'); // autoboxing in loop
    expect(failedIds).toContain('RS-Q01'); // nesting depth
    expect(failedIds).toContain('RS-Q02'); // method length
    expect(failedIds).toContain('RS-Q03'); // empty catch
    expect(failedIds).toContain('RS-Q04'); // unused imports
    expect(failedIds).toContain('RS-Q05'); // magic numbers
    expect(failedIds).toContain('RS-Q06'); // parameter count
    expect(failedIds).toContain('RS-Q07'); // cyclomatic complexity

    // Gate must block (all 10 fail → 0 pass, minimum is 2)
    const gate = runGate(results, 2);
    expect(gate.allowed).toBe(false);
    expect(gate.passedCount).toBe(0);
  });
});
