/**
 * Baseline pass-count snapshot.
 *
 * Records the EXACT pass count and EXACT failed rule IDs for every sample
 * that the demo relies on. Every count here is intentional: if a rule fix
 * changes a count, update the expected value AND add a row to
 * docs/DECISIONS.md explaining the change.
 *
 * Never relax an assertion to hide a regression - fix the code.
 *
 * Remaining non-passing samples are deliberate rule behaviour, not bugs:
 *   BankAccount.java  RS-Q05 - numeric demo data in main() (documented limitation)
 *   OverTheLimits.java RS-Q05 - literal in a parameter-list position
 *   Python Q05 sample counts - numeric demo data / literals above the limit
 */
import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseJava } from '../../src/parser/java-parser';
import { parsePython } from '../../src/parser/python-parser';
import { registry } from '../../src/rules/registry';
import { pythonRegistry } from '../../src/rules/python/registry-python';
import type { RuleResult } from '../../src/rules/rule';
import type { PythonRuleResult } from '../../src/rules/python/rule-python';

const samples  = path.join(process.cwd(), 'samples');
const JAVA_OPTS = { maxNestingDepth: 3, maxMethodLines: 30, maxParameters: 4, maxComplexity: 10 };
const PY_OPTS   = { maxNestingDepth: 3, maxFunctionLines: 30, maxParameters: 4, maxComplexity: 10 };

async function runJava(file: string): Promise<{ passed: number; failed: string[] }> {
  const source  = readFileSync(file, 'utf8');
  const tree    = await parseJava(source);
  const results: RuleResult[] = registry.map(rule => {
    const findings = rule.check(tree, source, JAVA_OPTS);
    return { ruleId: rule.id, title: rule.title, category: rule.category,
             passed: findings.length === 0, findings };
  });
  return {
    passed: results.filter(r => r.passed).length,
    failed: results.filter(r => !r.passed).map(r => r.ruleId).sort(),
  };
}

async function runPython(file: string): Promise<{ passed: number; failed: string[] }> {
  const source  = readFileSync(file, 'utf8');
  const tree    = await parsePython(source);
  const results: PythonRuleResult[] = pythonRegistry.map(rule => {
    const findings = rule.check(tree, source, PY_OPTS);
    return { ruleId: rule.id, title: rule.title, category: rule.category,
             passed: findings.length === 0, findings };
  });
  return {
    passed: results.filter(r => r.passed).length,
    failed: results.filter(r => !r.passed).map(r => r.ruleId).sort(),
  };
}

function j(file: string) { return path.join(samples, 'java', file); }
function p(file: string) { return path.join(samples, 'python', file); }

// ----------------------------------------------------------------- Java samples
describe('baseline snapshot: samples/java', () => {

  it('bad.java               0/10  all rules fail', async () => {
    const r = await runJava(j('bad.java'));
    expect(r.passed).toBe(0);
    expect(r.failed).toEqual(['RS-P01','RS-P02','RS-P03','RS-Q01','RS-Q02','RS-Q03','RS-Q04','RS-Q05','RS-Q06','RS-Q07']);
  });

  it('medium.java            6/10  P01 Q03 Q04 Q05 fail', async () => {
    const r = await runJava(j('medium.java'));
    expect(r.passed).toBe(6);
    expect(r.failed).toEqual(['RS-P01','RS-Q03','RS-Q04','RS-Q05'].sort());
  });

  it('good.java             10/10  all rules pass', async () => {
    const r = await runJava(j('good.java'));
    expect(r.passed).toBe(10);
    expect(r.failed).toEqual([]);
  });

  it('StudentGradeManager    0/10  all rules fail', async () => {
    const r = await runJava(j('StudentGradeManager.java'));
    expect(r.passed).toBe(0);
    expect(r.failed).toEqual(['RS-P01','RS-P02','RS-P03','RS-Q01','RS-Q02','RS-Q03','RS-Q04','RS-Q05','RS-Q06','RS-Q07']);
  });

  it('BankAccount.java       9/10  RS-Q05 flags numeric demo data in main()', async () => {
    // 1000.0/500.0/200.0/... are sample values, not logic constants. The rule
    // still reports them; documented in KNOWN_LIMITATIONS.md.
    const r = await runJava(j('BankAccount.java'));
    expect(r.passed).toBe(9);
    expect(r.failed).toEqual(['RS-Q05']);
  });

  it('TrapFalseAlarms.java  10/10  all rules pass', async () => {
    const r = await runJava(j('TrapFalseAlarms.java'));
    expect(r.passed).toBe(10);
    expect(r.failed).toEqual([]);
  });

  it('AtTheLimits.java      10/10  every rule exactly at its limit', async () => {
    // else-if chains continue the same nesting level, so complexity10() passes.
    const r = await runJava(j('AtTheLimits.java'));
    expect(r.passed).toBe(10);
    expect(r.failed).toEqual([]);
  });

  it('OverTheLimits.java     6/10  Q01 Q05 Q06 Q07 fail', async () => {
    const r = await runJava(j('OverTheLimits.java'));
    expect(r.passed).toBe(6);
    expect(r.failed).toEqual(['RS-Q01','RS-Q05','RS-Q06','RS-Q07'].sort());
  });

});

// --------------------------------------------------------------- Python samples
describe('baseline snapshot: samples/python', () => {

  it('bad.py                 0/8   all rules fail', async () => {
    const r = await runPython(p('bad.py'));
    expect(r.passed).toBe(0);
    expect(r.failed).toEqual(['PY-P01','PY-Q01','PY-Q02','PY-Q03','PY-Q04','PY-Q05','PY-Q06','PY-Q07']);
  });

  it('medium.py              5/8   P01 Q03 Q05 fail', async () => {
    const r = await runPython(p('medium.py'));
    expect(r.passed).toBe(5);
    expect(r.failed).toEqual(['PY-P01','PY-Q03','PY-Q05'].sort());
  });

  it('good.py                8/8   all rules pass', async () => {
    const r = await runPython(p('good.py'));
    expect(r.passed).toBe(8);
    expect(r.failed).toEqual([]);
  });

  it('BankAccount.py         7/8   PY-Q05 flags numeric demo data', async () => {
    const r = await runPython(p('BankAccount.py'));
    expect(r.passed).toBe(7);
    expect(r.failed).toEqual(['PY-Q05']);
  });

  it('TrapFalseAlarms.py     7/8   PY-Q05 flags numeric demo data', async () => {
    const r = await runPython(p('TrapFalseAlarms.py'));
    expect(r.passed).toBe(7);
    expect(r.failed).toEqual(['PY-Q05']);
  });

  it('AtTheLimits.py         7/8   PY-Q05 flags a literal in the boundary demo', async () => {
    const r = await runPython(p('AtTheLimits.py'));
    expect(r.passed).toBe(7);
    expect(r.failed).toEqual(['PY-Q05']);
  });

  it('OverTheLimits.py       4/8   Q01 Q05 Q06 Q07 fail', async () => {
    const r = await runPython(p('OverTheLimits.py'));
    expect(r.passed).toBe(4);
    expect(r.failed).toEqual(['PY-Q01','PY-Q05','PY-Q06','PY-Q07'].sort());
  });

});
