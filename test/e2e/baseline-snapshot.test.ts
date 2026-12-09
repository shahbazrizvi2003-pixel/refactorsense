/**
 * Phase 0.2 — Baseline pass-count snapshot.
 *
 * Records the EXACT pass count and EXACT failed rule IDs for every file
 * in samples/ as of the start of the hardening phases.
 *
 * HOW TO USE THIS FILE:
 *   - If a Phase 1 bug fix changes a count, update the expected value here
 *     AND add a row to docs/DECISIONS.md explaining the change.
 *   - If a sample file is edited, explain why in the commit message.
 *   - Never relax an assertion to hide a regression — fix the code.
 *
 * KNOWN BUGS captured in this baseline (to be fixed in Phase 1):
 *   RS-P02  flags Set.contains() and String.contains() — should not (1.5)
 *   RS-Q05  flags switch case literals and int day=3 — should not (1.10)
 *   PY-Q05  fires on almost every Python file due to 0/1 handling (1.10)
 *   AtTheLimits.java RS-Q01 depth-4 — file needs fixing (1.10)
 *   BankAccount.java RS-Q05 — false positive on OVERDRAFT_LIMIT/TRANSFER_LIMIT (1.10)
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

// ─── Java samples ─────────────────────────────────────────────────────────────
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

  it('BankAccount.java       9/10  BUG: RS-Q05 false positive (500.0, 10000.0)', async () => {
    // KNOWN BUG: 500.0 and 10000.0 in constants are flagged — will be 10/10 after 1.10
    const r = await runJava(j('BankAccount.java'));
    expect(r.passed).toBe(9);
    expect(r.failed).toEqual(['RS-Q05']);
  });

  it('TrapFalseAlarms.java   8/10  BUG: Q02 Q05 false positives remain', async () => {
    // RS-P02 fixed in task 1.5 — Set.contains() no longer flagged.
    // RS-Q02 (main > 30 lines) and RS-Q05 (day=3, case literals) still bugs — fixed in 1.10
    const r = await runJava(j('TrapFalseAlarms.java'));
    expect(r.passed).toBe(8);
    expect(r.failed).toEqual(['RS-Q02','RS-Q05'].sort());
  });

  it('AtTheLimits.java       8/10  BUG: Q01 Q05 false positives', async () => {
    // KNOWN BUGS: depth-4 nesting in file (1.10), magic number literal (1.10)
    const r = await runJava(j('AtTheLimits.java'));
    expect(r.passed).toBe(8);
    expect(r.failed).toEqual(['RS-Q01','RS-Q05'].sort());
  });

  it('OverTheLimits.java     6/10  Q01 Q05 Q06 Q07 fail (Q05 is a bug)', async () => {
    // KNOWN BUG: RS-Q05 should not fire (literal 5 in a param list) — will be fixed in 1.10
    const r = await runJava(j('OverTheLimits.java'));
    expect(r.passed).toBe(6);
    expect(r.failed).toEqual(['RS-Q01','RS-Q05','RS-Q06','RS-Q07'].sort());
  });

});

// ─── Python samples ───────────────────────────────────────────────────────────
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

  it('good.py                7/8   BUG: PY-Q05 false positive', async () => {
    // KNOWN BUG: PY-Q05 fires on 1 inside round(average, DECIMAL_PLACES) — will be 8/8 after 1.10
    const r = await runPython(p('good.py'));
    expect(r.passed).toBe(7);
    expect(r.failed).toEqual(['PY-Q05']);
  });

  it('BankAccount.py         7/8   BUG: PY-Q05 false positive', async () => {
    // KNOWN BUG: 500.0 and 10000.0 — will be 8/8 after 1.10
    const r = await runPython(p('BankAccount.py'));
    expect(r.passed).toBe(7);
    expect(r.failed).toEqual(['PY-Q05']);
  });

  it('TrapFalseAlarms.py     7/8   BUG: PY-Q05 false positive', async () => {
    // KNOWN BUG: 50 in MIN_SCORE * HALF flagged — will be 8/8 after 1.10
    const r = await runPython(p('TrapFalseAlarms.py'));
    expect(r.passed).toBe(7);
    expect(r.failed).toEqual(['PY-Q05']);
  });

  it('AtTheLimits.py         7/8   BUG: PY-Q05 false positive', async () => {
    // KNOWN BUG: literal in function body — will be 8/8 after 1.10
    const r = await runPython(p('AtTheLimits.py'));
    expect(r.passed).toBe(7);
    expect(r.failed).toEqual(['PY-Q05']);
  });

  it('OverTheLimits.py       4/8   Q01 Q05 Q06 Q07 fail (Q05 is a bug)', async () => {
    // KNOWN BUG: PY-Q05 false positive (5 in param list) — will be 5/8 after 1.10
    const r = await runPython(p('OverTheLimits.py'));
    expect(r.passed).toBe(4);
    expect(r.failed).toEqual(['PY-Q01','PY-Q05','PY-Q06','PY-Q07'].sort());
  });

});
