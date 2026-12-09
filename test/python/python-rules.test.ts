import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parsePython } from '../../src/parser/python-parser';
import { pythonRegistry } from '../../src/rules/python/registry-python';
import type { PythonRuleResult } from '../../src/rules/python/rule-python';

const fixtures = path.join(process.cwd(), 'test', 'fixtures');

async function runPythonRules(file: string) {
  const source = readFileSync(path.join(fixtures, file), 'utf8');
  const tree   = await parsePython(source);
  const results: PythonRuleResult[] = pythonRegistry.map(rule => {
    const findings = rule.check(tree, source, {
      maxNestingDepth: 3, maxFunctionLines: 30,
      maxParameters: 4,  maxComplexity: 10,
    });
    return { ruleId: rule.id, title: rule.title, category: rule.category,
             passed: findings.length === 0, findings };
  });
  return results;
}

describe('Python parser', () => {
  it('parses a simple Python class', async () => {
    const tree = await parsePython('def hello():\n    print("hi")\n');
    expect(tree.rootNode.type).toBe('module');
    expect(tree.rootNode.hasError).toBe(false);
  });
});

describe('Python rules — bad.py fails all rules', () => {
  it('every rule fails on bad.py', async () => {
    const results = await runPythonRules('py-all-rules-fail.py');

    console.log('\n── bad.py Python results ──');
    for (const r of results) {
      const icon = r.passed ? '✓ PASS' : '✗ FAIL';
      console.log(`${icon}  ${r.ruleId}  ${r.title}`);
      if (!r.passed) console.log(`       → ${r.findings[0]?.message} (line ${r.findings[0]?.line})`);
    }

    const failedIds = results.filter(r => !r.passed).map(r => r.ruleId);
    expect(failedIds).toContain('PY-P01');
    expect(failedIds).toContain('PY-Q01');
    expect(failedIds).toContain('PY-Q02');
    expect(failedIds).toContain('PY-Q03');
    expect(failedIds).toContain('PY-Q04');
    expect(failedIds).toContain('PY-Q05');
    expect(failedIds).toContain('PY-Q06');
    expect(failedIds).toContain('PY-Q07');
  });
});
