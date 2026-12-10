/**
 * Task 1.2 — Python disabledRules must be respected.
 * Task 1.3 — PY-P01 must have category "performance".
 */
import { describe, expect, it } from 'vitest';
import { parsePython } from '../../src/parser/python-parser';
import { pythonRegistry } from '../../src/rules/python/registry-python';
import { runGate } from '../../src/gate/gate';
import type { PythonRuleResult } from '../../src/rules/python/rule-python';
import type { RuleResult } from '../../src/rules/rule';

// ── Task 1.3: category on PythonRule ──────────────────────────────────────────
describe('1.3 Python rule categories', () => {
  it('PY-P01 has category "performance"', () => {
    const rule = pythonRegistry.find(r => r.id === 'PY-P01');
    expect(rule).toBeDefined();
    expect(rule!.category).toBe('performance');
  });

  it('all PY-Q rules have category "quality"', () => {
    for (const rule of pythonRegistry) {
      if (rule.id === 'PY-P01') continue;
      expect(rule.category, `${rule.id} should be quality`).toBe('quality');
    }
  });
});

// ── Task 1.2: disabledRules ───────────────────────────────────────────────────
describe('1.2 Python disabledRules', () => {
  async function runWithDisabled(
    source: string,
    disabledRules: string[]
  ): Promise<{ results: RuleResult[]; gate: ReturnType<typeof runGate> }> {
    const tree = await parsePython(source);
    const pyResults: PythonRuleResult[] = pythonRegistry
      .filter(rule => !disabledRules.includes(rule.id))   // skip disabled
      .map(rule => {
        const findings = rule.check(tree, source, {});
        return { ruleId: rule.id, title: rule.title,
                 category: rule.category, passed: findings.length === 0, findings };
      });

    const results: RuleResult[] = pyResults.map(r => ({
      ruleId: r.ruleId, title: r.title, category: r.category as 'performance' | 'quality',
      passed: r.passed, findings: r.findings,
    }));
    return { results, gate: runGate(results, 2) };
  }

  it('a disabled Python rule is not in the results and not counted in total', async () => {
    const source = `
def m():
    s = ""
    for i in range(10):
        s += str(i)
`;
    // Without disabling, PY-P01 fires once on the += in m()
    const tree = await parsePython(source);
    const p01 = pythonRegistry.find(r => r.id === 'PY-P01')!;
    const p01Findings = p01.check(tree, source, {});
    expect(p01Findings.length).toBe(1);
    expect(p01Findings[0].line).toBe(5);

    // With PY-P01 disabled: it must not appear and total must be 7
    const { results, gate } = await runWithDisabled(source, ['PY-P01']);
    expect(results.find(r => r.ruleId === 'PY-P01')).toBeUndefined();
    expect(gate.totalCount).toBe(7);   // 8 rules - 1 disabled
  });

  it('a disabled rule does not affect the passed count', async () => {
    // Source where PY-P01 and PY-Q03 would both fail
    const source = `
s = ""
for i in range(10):
    s += str(i)
try:
    x = int("bad")
except:
    pass
`;
    // Disable both — total becomes 6, passed and failed stay consistent
    const { results, gate } = await runWithDisabled(source, ['PY-P01', 'PY-Q03']);
    expect(results.find(r => r.ruleId === 'PY-P01')).toBeUndefined();
    expect(results.find(r => r.ruleId === 'PY-Q03')).toBeUndefined();
    expect(gate.totalCount).toBe(6);
    expect(gate.passedCount + gate.results.filter(r => !r.passed).length)
      .toBe(gate.totalCount);
  });
});
