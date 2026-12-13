import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parsePython } from '../../src/parser/python-parser';
import { pyQ07Complexity } from '../../src/rules/python/py-q07-complexity';

const fixtures = path.join(process.cwd(), 'test', 'fixtures');

async function check(file: string, options = {}) {
  const source = readFileSync(path.join(fixtures, file), 'utf8');
  const tree   = await parsePython(source);
  return pyQ07Complexity.check(tree, source, options);
}

describe('PY-Q07 cyclomatic complexity', () => {
  it('flags functions with complexity above 10', async () => {
    const findings = await check('py-q07-bad.py');
    expect(findings.length).toBe(1);
    expect(findings[0].ruleId).toBe('PY-Q07');
    expect(findings[0].message).toMatch(/1[1-9]|[2-9]\d/);
  });

  it('passes functions with complexity at or below 10', async () => {
    expect(await check('py-q07-good.py')).toEqual([]);
  });

  it('respects custom maxComplexity', async () => {
    const findings = await check('py-q07-good.py', { maxComplexity: 2 });
    expect(findings.length).toBe(1);
    expect(findings[0].ruleId).toBe('PY-Q07');
    expect(findings[0].line).toBe(3);
  });

  it('does not count a with-statement as a branch', async () => {
    const source = 'def f():\n    with open("x") as f:\n        pass\n';
    const tree = await parsePython(source);
    expect(pyQ07Complexity.check(tree, source, { maxComplexity: 1 })).toEqual([]);
  });

  it('counts match/case arms as branches', async () => {
    const source =
      'def f(x):\n' +
      '    match x:\n' +
      '        case 1:\n' +
      '            pass\n' +
      '        case 2:\n' +
      '            pass\n';
    const tree = await parsePython(source);
    const findings = pyQ07Complexity.check(tree, source, { maxComplexity: 2 });
    expect(findings.length).toBe(1);
    expect(findings[0].message).toMatch(/complexity 3/);
  });

  it('measures nested functions separately', async () => {
    const source =
      'def outer():\n' +
      '    def inner():\n' +
      '        if 1: pass\n' +
      '        if 2: pass\n' +
      '        if 3: pass\n';
    const tree = await parsePython(source);
    const findings = pyQ07Complexity.check(tree, source, { maxComplexity: 1 });
    // Only inner() is 4; outer() must stay at 1.
    expect(findings.length).toBe(1);
    expect(findings[0].line).toBe(2);
  });
});
